import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  getClinic: vi.fn(),
  dialogMock: vi.fn(),
  routerPush: vi.fn()
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({ dialog: mocks.dialogMock, notify: vi.fn() })
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: mocks.routerPush }),
  useRoute: () => ({ path: "/settings", query: {} })
}));

vi.mock("@/services", () => ({
  default: { clinics: { getClinic: mocks.getClinic } }
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: {
      activeContext: { clinic_id: "c1", clinic: { name: "Clínica do Jão" } }
    },
    can: (code: string) => mocks.permissions.includes(code),
    $reset: vi.fn()
  })
}));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: { template: "<div><slot /></div>", props: ["title"] }
}));
vi.mock("@/components/modals/ModalInviteCreate.vue", () => ({
  default: { name: "ModalInviteCreate" }
}));

const stubs = {
  QBtn: {
    props: ["label"],
    emits: ["click"],
    template: "<button @click=\"$emit('click')\">{{ label }}</button>"
  },
  QInput: {
    props: ["modelValue", "id"],
    template: '<input :id="id" :value="modelValue" readonly />'
  },
  QIcon: { template: "<i />" },
  QSkeleton: { template: '<div class="skeleton" />' }
};

async function mountSettings() {
  const { default: SettingsPage } = await import("@/pages/settings.vue");
  const wrapper = mount(SettingsPage, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

describe("pages/settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions = [
      "clinic.read",
      "team.read",
      "scheduling_invites.write"
    ];
    mocks.getClinic.mockResolvedValue({
      id: "c1",
      name: "Clínica do Jão",
      cnpjf: "62480881000142",
      email: "contato@jao.com",
      phone: "41999990000"
    });
  });

  it("mostra os dados da clínica ativa só para leitura", async () => {
    const wrapper = await mountSettings();

    expect(mocks.getClinic).toHaveBeenCalledWith("c1");
    const value = (id: string) =>
      (wrapper.find(`#${id}`).element as HTMLInputElement).value;
    expect(value("settings-name")).toBe("Clínica do Jão");
    expect(value("settings-cnpj")).toBe("62.480.881/0001-42");
    expect(value("settings-phone")).toBe("(41) 99999-0000");
    expect(
      wrapper.find("#settings-email").attributes("readonly")
    ).toBeDefined();
    expect(wrapper.text()).toContain("Tudo o que vale para a Clínica do Jão");
  });

  it("seções sem API aparecem como 'Em breve'", async () => {
    const wrapper = await mountSettings();

    for (const id of ["hours", "billing", "privacy", "notifications"]) {
      expect(
        wrapper.find(`[data-test="settings-nav-settings-${id}"]`).text()
      ).toContain("Em breve");
    }
    expect(
      wrapper.find('[data-test="settings-nav-settings-clinic"]').text()
    ).not.toContain("Em breve");
  });

  it("'Gerar link' abre o convite de agendamento e 'Abrir equipe' leva a /team", async () => {
    const wrapper = await mountSettings();

    await wrapper.find('[data-test="settings-invite"]').trigger("click");
    expect(mocks.dialogMock).toHaveBeenCalledTimes(1);

    await wrapper.find('[data-test="settings-team"]').trigger("click");
    expect(mocks.routerPush).toHaveBeenCalledWith("/team");
  });

  it("sem permissão de convite/equipe os atalhos somem", async () => {
    mocks.permissions = ["clinic.read"];
    const wrapper = await mountSettings();

    expect(wrapper.find('[data-test="settings-invite"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="settings-team"]').exists()).toBe(false);
  });

  it("erro ao carregar a clínica oferece tentar de novo", async () => {
    mocks.getClinic.mockRejectedValueOnce(new Error("falhou"));
    const wrapper = await mountSettings();

    expect(wrapper.find('[data-test="settings-error"]').text()).toContain(
      "Não foi possível carregar os dados da clínica."
    );

    await wrapper
      .findAll("button")
      .find(button => button.text() === "Tentar novamente")!
      .trigger("click");
    await flushPromises();

    expect(mocks.getClinic).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-test="settings-error"]').exists()).toBe(false);
  });
});
