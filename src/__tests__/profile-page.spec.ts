import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import { MembershipStatus } from "@/interfaces/clinic";

type Query = Record<string, string>;

const { myClinicsMock, holder, replaceMock, routerPushMock } = vi.hoisted(
  () => ({
    myClinicsMock: vi.fn(),
    holder: { route: { path: "/profile", query: {} as Query } },
    replaceMock: vi.fn(),
    routerPushMock: vi.fn()
  })
);

// A aba vive na URL (?tab=): o teste controla a query e o router.replace.
vi.mock("vue-router", () => ({
  useRoute: () => holder.route,
  useRouter: () => ({
    replace: replaceMock,
    push: routerPushMock,
    currentRoute: { value: holder.route }
  })
}));

vi.mock("@/services", () => ({
  default: {
    clinics: { myClinics: myClinicsMock },
    auth: { selectClinic: vi.fn() }
  }
}));

// O store real: o mock global do setup não tem `memberships`.
vi.mock("@/stores/clinic", async importOriginal => ({
  ...(await importOriginal())
}));

vi.mock("@/stores/user", async importOriginal => ({
  ...(await importOriginal())
}));

vi.mock("@/services/queries", () => ({
  prefetchRoute: vi.fn().mockResolvedValue(undefined)
}));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: {
    template: "<div><slot /></div>",
    props: ["title"]
  }
}));

vi.mock("@/components/clinics/CreateClinicDialog.vue", () => ({
  default: {
    template: '<div data-testid="create-clinic-dialog" />',
    props: ["open"]
  }
}));

async function mountPage() {
  const { default: ProfilePage } = await import("@/pages/profile.vue");
  return mount(ProfilePage, {
    global: {
      stubs: {
        QCard: { template: "<div><slot /></div>", props: ["flat", "bordered"] },
        QTabs: {
          template:
            "<div @click=\"$event.target.dataset.tab && $emit('update:modelValue', $event.target.dataset.tab)\"><slot /></div>",
          props: [
            "modelValue",
            "noCaps",
            "align",
            "activeColor",
            "indicatorColor"
          ],
          emits: ["update:modelValue"]
        },
        QTab: {
          template:
            '<button :data-test="name" :data-tab="name">{{ label }}</button>',
          props: ["name", "label"]
        },
        QToggle: {
          template: "<label>{{ label }}</label>",
          props: ["modelValue", "label", "disable"]
        },
        QTabPanels: { template: "<div><slot /></div>", props: ["animated"] },
        QTabPanel: { template: "<div><slot /></div>", props: ["name"] },
        QSeparator: { template: "<hr />" },
        QAvatar: {
          template: "<span><slot /></span>",
          props: ["size", "color", "textColor", "icon"]
        },
        QBtn: {
          template:
            "<button @click=\"$emit('click')\">{{ label }}<slot /></button>",
          props: ["label", "icon", "flat", "unelevated", "noCaps", "color"],
          emits: ["click"]
        },
        QIcon: { template: "<span />", props: ["name", "size", "color"] },
        QChip: {
          template: "<span><slot /></span>",
          props: ["color", "textColor", "dense", "noCaps", "outline"]
        },
        QSkeleton: {
          template: '<div data-testid="skeleton" />',
          props: ["type", "width", "height"]
        }
      }
    }
  });
}

function membership(name: string, overrides: Record<string, unknown> = {}) {
  return {
    membership_id: `m-${name}`,
    status: MembershipStatus.ACTIVE,
    clinic: { id: `c-${name}`, name, cnpjf: "12345678000190" },
    roles: [{ id: "r1", name: "owner" }],
    ...overrides
  };
}

describe("pages/profile", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    myClinicsMock.mockReset();
    routerPushMock.mockReset();
    holder.route = reactive({ path: "/profile", query: {} as Query });
    replaceMock.mockReset();
    replaceMock.mockImplementation((to: { query: Query }) => {
      holder.route.query = to.query;
    });
    localStorage.clear();
    localStorage.setItem(
      "user",
      JSON.stringify({
        name: "Ana",
        lastname: "Souza",
        email: "ana@x.com",
        cnpjf: "12345678901",
        phone: "11987654321",
        created_at: "2026-11-03T12:00:00.000Z"
      })
    );
  });

  it("aba perfil mostra os dados da conta e a clínica ativa (se houver)", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);
    localStorage.setItem(
      "clinic",
      JSON.stringify({
        membership_id: "m-Clínica Alpha",
        clinic_id: "c-Clínica Alpha",
        clinic: { id: "c-Clínica Alpha", name: "Clínica Alpha" }
      })
    );

    const wrapper = await mountPage();

    expect(wrapper.find("h1").text()).toBe("Ana Souza");
    expect(wrapper.text()).toContain("ana@x.com");
    expect(wrapper.text()).toContain("membro desde nov/2026");
    // documento e telefone formatados
    expect(wrapper.text()).toContain("123.456.789-01");
    expect(wrapper.text()).toContain("(11) 98765-4321");
    expect(
      wrapper.find('[data-test="profile-active-clinic"]').text()
    ).toContain("Clínica Alpha");
    wrapper.unmount();
  });

  it("'Trocar de clínica' leva à lista de clínicas", async () => {
    myClinicsMock.mockResolvedValue([]);
    const wrapper = await mountPage();

    await wrapper.find('[data-test="profile-switch-clinic"]').trigger("click");

    expect(routerPushMock).toHaveBeenCalledWith("/clinics");
    wrapper.unmount();
  });

  it("aba segurança mostra senha e sessões como 'Em breve'", async () => {
    holder.route.query = { tab: "security" };
    myClinicsMock.mockResolvedValue([]);
    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("Alterar senha");
    expect(wrapper.text()).toContain("Sessões conectadas");
    expect(
      wrapper.find(".mk-profile__security").findAll(".mk-soon-badge")
    ).toHaveLength(2);
    wrapper.unmount();
  });

  it("aba clínicas lista os vínculos e abre o diálogo de criação", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('[data-test="clinics"]').trigger("click");
    await flushPromises();
    // a troca de aba vai para a URL
    expect(replaceMock).toHaveBeenCalledWith({
      path: "/profile",
      query: { tab: "clinics" }
    });

    expect(wrapper.text()).toContain("Clínica Alpha");
    expect(wrapper.text()).toContain("Minhas clínicas");

    const createButton = wrapper
      .findAll("button")
      .find(button => button.text().includes("Criar clínica"))!;
    await createButton.trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-testid="create-clinic-dialog"]').exists()).toBe(
      true
    );
    wrapper.unmount();
  });

  it("sem clínica ativa o cartão avisa e oferece escolher uma", async () => {
    myClinicsMock.mockResolvedValue([]);

    const wrapper = await mountPage();

    const card = wrapper.find('[data-test="profile-active-clinic"]').text();
    expect(card).toContain("Nenhuma clínica ativa");
    expect(card).toContain("Escolher clínica");
    wrapper.unmount();
  });

  it("não envia nada para navegação externa ao montar a aba perfil", async () => {
    myClinicsMock.mockResolvedValue([]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(routerPushMock).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
