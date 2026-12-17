import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notifyMock, pushMock, selectClinicMock } from "@/__tests__/setup";
import { MembershipStatus } from "@/interfaces/clinic";

const { myClinicsMock, currentUser } = vi.hoisted(() => ({
  myClinicsMock: vi.fn(),
  currentUser: {} as Record<string, unknown>
}));

// Saudação e rodapé leem nome e e-mail do usuário logado.
vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    state: { currentUser },
    cleanCurrentUser: vi.fn()
  })
}));

// O setup global mocka o store; a página usa o store real.
vi.mock("@/stores/clinic", async importOriginal => ({
  ...(await importOriginal())
}));

vi.mock("@/services", () => ({
  default: {
    clinics: { myClinics: myClinicsMock },
    auth: { selectClinic: selectClinicMock }
  }
}));

async function mountPage() {
  const { default: ClinicsPage } = await import("@/pages/clinics.vue");
  return mount(ClinicsPage, {
    global: {
      stubs: {
        QCard: { template: "<div><slot /></div>" },
        QBtn: {
          template:
            "<button @click=\"$emit('click')\">{{ label }}<slot /></button>",
          props: [
            "label",
            "icon",
            "flat",
            "dense",
            "unelevated",
            "noCaps",
            "color"
          ],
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
        },
        QTooltip: { template: "<span><slot /></span>" },
        CreateClinicDialog: {
          props: ["modelValue"],
          template: '<div v-if="modelValue" data-test="create-clinic-dialog" />'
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

describe("pages/clinics", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    myClinicsMock.mockReset();
    selectClinicMock.mockReset();
    localStorage.clear();
    for (const key of Object.keys(currentUser)) delete currentUser[key];
  });

  it("mostra skeletons enquanto carrega", async () => {
    myClinicsMock.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountPage();

    expect(wrapper.find('[data-testid="skeleton"]').exists()).toBe(true);
    expect(wrapper.text()).not.toContain("Nenhuma clínica vinculada");
    wrapper.unmount();
  });

  it("mostra estado vazio quando não há vínculos", async () => {
    myClinicsMock.mockResolvedValue([]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain("Nenhuma clínica vinculada");
    expect(wrapper.text()).toContain("convite");
    wrapper.unmount();
  });

  it("lista as clínicas com status e papéis", async () => {
    myClinicsMock.mockResolvedValue([
      membership("Clínica Alpha"),
      membership("Clínica Beta", { status: MembershipStatus.SUSPENDED })
    ]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain("Clínica Alpha");
    expect(wrapper.text()).toContain("Clínica Beta");
    const statuses = wrapper
      .findAll('[data-test="membership-status"]')
      .map(node => node.text());
    expect(statuses).toEqual(["Ativa", "Suspensa"]);
    expect(wrapper.text()).toContain("Proprietário");
    expect(wrapper.text()).toContain("CNPJ 12.345.678/0001-90");
    // vínculo suspenso não tem botão de entrar
    expect(
      wrapper.find('[data-test="membership-m-Clínica Beta"]').text()
    ).not.toContain("Entrar");
    wrapper.unmount();
  });

  it("cumprimenta pelo primeiro nome e mostra o e-mail para convites", async () => {
    currentUser.name = "Maria Silva";
    currentUser.email = "maria@clinica.com";
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find("h1").text()).toBe("Olá, Maria");
    expect(wrapper.text()).toContain("maria@clinica.com");
    wrapper.unmount();
  });

  it("sem nome cadastrado a saudação fica só 'Olá'", async () => {
    myClinicsMock.mockResolvedValue([]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.find("h1").text()).toBe("Olá");
    wrapper.unmount();
  });

  it("'Voltar ao painel' só aparece com clínica ativa", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.find('[data-test="back-to-app"]').exists()).toBe(false);
    wrapper.unmount();

    const { useClinicStore } = await import("@/stores/clinic");
    useClinicStore().state.activeContext = {
      membership_id: "m-Clínica Alpha",
      clinic: { id: "c-Clínica Alpha", name: "Clínica Alpha" }
    } as never;

    const withClinic = await mountPage();
    await flushPromises();
    expect(withClinic.find('[data-test="back-to-app"]').exists()).toBe(true);
    // a clínica atual aparece como ativa, sem botão de entrar
    expect(withClinic.find('[data-test="go-to-active"]').exists()).toBe(true);
    withClinic.unmount();
  });

  it("cartão 'Abrir mais uma clínica' abre o diálogo de criação", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);

    const wrapper = await mountPage();
    await flushPromises();
    expect(wrapper.find('[data-test="create-clinic-dialog"]').exists()).toBe(
      false
    );

    await wrapper.find('[data-test="card-create-clinic"]').trigger("click");

    expect(wrapper.find('[data-test="create-clinic-dialog"]').exists()).toBe(
      true
    );
    wrapper.unmount();
  });

  it("mostra erro com opção de tentar novamente", async () => {
    myClinicsMock.mockRejectedValue(new Error("boom"));

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain(
      "Não foi possível carregar suas clínicas."
    );
    expect(wrapper.text()).toContain("Tentar novamente");

    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);
    await wrapper
      .findAll("button")
      .find(button => button.text().includes("Tentar novamente"))!
      .trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Clínica Alpha");
    wrapper.unmount();
  });

  it("só busca as clínicas uma vez por montagem", async () => {
    myClinicsMock.mockResolvedValue([]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(myClinicsMock).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it("mostra o banner de seleção com mais de um vínculo ativo", async () => {
    myClinicsMock.mockResolvedValue([
      membership("Clínica Alpha"),
      membership("Clínica Beta")
    ]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain("Selecione uma das suas clínicas ativas");
    wrapper.unmount();
  });

  it("sem pendência (um vínculo) não mostra o banner", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.text()).not.toContain(
      "Selecione uma das suas clínicas ativas"
    );
    expect(wrapper.text()).toContain("Entrar");
    wrapper.unmount();
  });

  it("botão Entrar seleciona o vínculo e navega para /", async () => {
    myClinicsMock.mockResolvedValue([membership("Clínica Alpha")]);
    selectClinicMock.mockResolvedValue({
      data: {
        data: {
          token: "tenant",
          membership_id: "m-Clínica Alpha",
          clinic_id: "c-Clínica Alpha",
          clinic: { id: "c-Clínica Alpha" }
        }
      },
      error: null
    });

    const wrapper = await mountPage();
    await flushPromises();

    const enterButton = wrapper
      .findAll("button")
      .find(button => button.text().includes("Entrar"))!;
    await enterButton.trigger("click");
    await flushPromises();

    expect(selectClinicMock).toHaveBeenCalledWith({
      membership_id: "m-Clínica Alpha"
    });
    expect(localStorage.getItem("token")).toBe("tenant");
    expect(pushMock).toHaveBeenCalledWith("/");
    expect(notifyMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "positive" })
    );
    wrapper.unmount();
  });
});
