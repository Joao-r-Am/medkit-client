import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  revoke: vi.fn(),
  procedures: vi.fn(),
  exams: vi.fn(),
  professionals: vi.fn(),
  copy: vi.fn(),
  dialogCreate: vi.fn()
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { width: 1280 } }),
  copyToClipboard: mocks.copy,
  Dialog: { create: mocks.dialogCreate },
  useDialogPluginComponent: Object.assign(
    () => ({
      dialogRef: { value: null },
      onDialogHide: vi.fn(),
      onDialogOK: vi.fn(),
      onDialogCancel: vi.fn()
    }),
    { emits: ["ok", "hide"] }
  )
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: {
      activeContext: { clinic_id: "c1", clinic: { name: "Clínica Bem Estar" } }
    },
    can: () => true
  })
}));

vi.mock("@/services", () => ({
  default: {
    schedulingInvites: { create: mocks.create, revoke: mocks.revoke },
    exams: { getList: mocks.exams }
  }
}));

vi.mock("@/services/queries", () => ({
  loadProfessionalOptions: mocks.professionals,
  loadProcedures: mocks.procedures
}));

vi.mock("@/utils/toast", () => ({
  default: { successToasty: vi.fn(), errorToasty: vi.fn() }
}));

const stubs = {
  QDialog: { template: "<div><slot /></div>" },
  QBtn: {
    props: ["label", "href"],
    emits: ["click"],
    template:
      '<a v-if="href" :href="href">{{ label }}</a><button v-else @click="$emit(\'click\')">{{ label }}</button>'
  },
  QSelect: {
    name: "QSelect",
    props: ["modelValue", "options"],
    emits: ["update:model-value"],
    template: "<div />"
  },
  QIcon: { template: "<i />" },
  QItem: { template: "<div><slot /></div>" },
  QItemSection: { template: "<div><slot /></div>" },
  QItemLabel: { template: "<div><slot /></div>" }
};

const INVITE = {
  id: "inv1",
  token: "tok",
  url: "https://app/#/to-schedule/tok",
  expires_at: "2026-12-23T12:00:00.000Z"
};

async function mountModal() {
  const { default: Modal } =
    await import("@/components/modals/ModalInviteCreate.vue");
  const wrapper = mount(Modal, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

const button = (
  wrapper: Awaited<ReturnType<typeof mountModal>>,
  label: string
) => wrapper.findAll("button").find(item => item.text() === label)!;

describe("ModalInviteCreate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.professionals.mockResolvedValue([{ id: "p1", name: "Dra. Ana" }]);
    mocks.procedures.mockResolvedValue({
      items: [{ id: "pr1", name: "Limpeza" }],
      truncated: false
    });
    mocks.exams.mockResolvedValue({
      data: [{ id: "ex1", name: "Hemograma" }],
      meta: { total: 1, lastPage: 1 }
    });
    mocks.create.mockResolvedValue(INVITE);
    mocks.revoke.mockResolvedValue({ revoked: true });
    mocks.copy.mockResolvedValue(undefined);
  });

  it("abre nas opções, sem gerar link sozinho", async () => {
    const wrapper = await mountModal();

    expect(wrapper.find('[data-test="invite-options"]').exists()).toBe(true);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("gera com profissional, validade em dias e serviços escolhidos", async () => {
    const wrapper = await mountModal();
    const selects = wrapper.findAllComponents({ name: "QSelect" });

    expect(selects[0]!.props("options")[0]).toEqual({
      label: "Qualquer profissional",
      value: ""
    });
    selects[0]!.vm.$emit("update:model-value", "p1");
    selects[1]!.vm.$emit("update:model-value", ["procedure:pr1", "exam:ex1"]);
    await button(wrapper, "48 horas").trigger("click");
    await button(wrapper, "Gerar link").trigger("click");
    await flushPromises();

    expect(mocks.create).toHaveBeenCalledWith({
      expires_in_days: 2,
      professional_id: "p1",
      procedure_ids: ["pr1"],
      exam_ids: ["ex1"]
    });
    expect(wrapper.find('[data-test="invite-url"]').text()).toBe(INVITE.url);
    expect(wrapper.text()).toContain("vale para 1 agendamento");
    expect(wrapper.text()).toContain("Dra. Ana");
    expect(wrapper.text()).toContain("Limpeza, Hemograma");
  });

  it("sem opções, o payload só leva a validade padrão de 7 dias", async () => {
    const wrapper = await mountModal();
    await button(wrapper, "Gerar link").trigger("click");
    await flushPromises();

    expect(mocks.create).toHaveBeenCalledWith({ expires_in_days: 7 });
  });

  it("Enviar no WhatsApp abre o wa.me com o texto e o link", async () => {
    const wrapper = await mountModal();
    await button(wrapper, "Gerar link").trigger("click");
    await flushPromises();

    const href = wrapper.find('a[href^="https://wa.me/"]').attributes("href")!;
    const text = decodeURIComponent(href.split("?text=")[1]!);
    expect(text).toContain("Clínica Bem Estar");
    expect(text).toContain(INVITE.url);
  });

  it("copia o link", async () => {
    const wrapper = await mountModal();
    await button(wrapper, "Gerar link").trigger("click");
    await flushPromises();

    await button(wrapper, "Copiar link").trigger("click");
    expect(mocks.copy).toHaveBeenCalledWith(INVITE.url);
  });

  it("desativar pede confirmação, chama o DELETE e permite gerar outro", async () => {
    let confirm: (() => void) | undefined;
    mocks.dialogCreate.mockReturnValue({
      onOk: (callback: () => void) => {
        confirm = callback;
      }
    });
    const wrapper = await mountModal();
    await button(wrapper, "Gerar link").trigger("click");
    await flushPromises();

    await button(wrapper, "Desativar link").trigger("click");
    expect(mocks.revoke).not.toHaveBeenCalled();
    confirm!();
    await flushPromises();

    expect(mocks.revoke).toHaveBeenCalledWith("inv1");
    expect(wrapper.find('[data-test="invite-revoked"]').exists()).toBe(true);
    expect(button(wrapper, "Gerar novo link").exists()).toBe(true);
  });
});
