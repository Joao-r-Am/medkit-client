import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const api = () => ({
    create: vi.fn().mockResolvedValue({ data: {}, error: null }),
    update: vi.fn().mockResolvedValue({ data: {}, error: null }),
    getById: vi.fn()
  });
  return {
    onDialogOK: vi.fn(),
    patients: api(),
    professionals: api(),
    procedures: api(),
    exams: api(),
    loadProfessionals: vi.fn()
  };
});

vi.mock("quasar", () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { width: 1280 } }),
  useDialogPluginComponent: Object.assign(
    () => ({
      dialogRef: { value: null },
      onDialogHide: vi.fn(),
      onDialogOK: mocks.onDialogOK,
      onDialogCancel: vi.fn()
    }),
    { emits: ["ok", "hide"] }
  )
}));

vi.mock("@/services", () => ({
  default: {
    patients: mocks.patients,
    professionals: mocks.professionals,
    procedures: mocks.procedures,
    exams: mocks.exams
  }
}));

vi.mock("@/services/queries", () => ({
  loadProfessionals: mocks.loadProfessionals
}));

vi.mock("@/utils/toast", () => ({
  default: {
    removeAll: vi.fn(),
    successToasty: vi.fn(),
    warnToasty: vi.fn(),
    errorToasty: vi.fn()
  }
}));

/** Campo que repassa `id`/`data-test` e devolve o texto digitado. */
const inputStub = {
  props: ["modelValue", "readonly"],
  emits: ["update:model-value"],
  template:
    '<input :value="modelValue" :readonly="readonly" @input="$emit(\'update:model-value\', $event.target.value)" />'
};

const stubs = {
  QDialog: { template: "<div><slot /></div>" },
  QForm: {
    template: "<form><slot /></form>",
    methods: { validate: () => Promise.resolve(true) }
  },
  QBtn: {
    props: ["label"],
    emits: ["click"],
    template: "<button @click=\"$emit('click')\">{{ label }}</button>"
  },
  QInput: inputStub,
  QSelect: {
    name: "QSelect",
    props: ["modelValue", "options", "readonly"],
    emits: ["update:model-value", "input-value", "filter"],
    template: "<div />"
  },
  QCheckbox: { props: ["label"], template: "<label>{{ label }}</label>" },
  QIcon: { template: "<i />" },
  DateField: { props: ["modelValue"], template: "<div />" }
};

type Wrapper = ReturnType<typeof mount>;

async function type(wrapper: Wrapper, id: string, value: string) {
  await wrapper.find(`#${id}`).setValue(value);
}

async function save(wrapper: Wrapper, test: string) {
  await wrapper.find(`[data-test="${test}"]`).trigger("click");
  await flushPromises();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.loadProfessionals.mockResolvedValue({ items: [], truncated: false });
});

describe("ModalUserEdit (paciente)", () => {
  it("cria com o mesmo payload de antes (CPF só com dígitos)", async () => {
    const { default: Modal } = await import("../ModalUserEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Novo paciente" },
      global: { stubs }
    });

    expect(wrapper.text()).toContain("Os campos com * são obrigatórios");
    expect(wrapper.text()).toContain("O CPF evita cadastro duplicado");

    await type(wrapper, "patient-name", "Ana Souza");
    await type(wrapper, "patient-document", "123.456.789-01");
    await type(wrapper, "patient-phone", "11987654321");
    await type(wrapper, "patient-email", "ana@x.com");
    await save(wrapper, "save-patient");

    expect(mocks.patients.create).toHaveBeenCalledWith({
      name: "Ana Souza",
      document: "12345678901",
      phone: "11987654321",
      email: "ana@x.com",
      observations: undefined
    });
    expect(mocks.onDialogOK).toHaveBeenCalled();
  });

  it("edita carregando os dados do paciente", async () => {
    mocks.patients.getById.mockResolvedValue({
      data: { name: "Ana", document: "12345678901", email: "a@x.com" },
      error: null
    });
    const { default: Modal } = await import("../ModalUserEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Editar paciente", patient_id: "p1" },
      global: { stubs }
    });
    await flushPromises();

    expect(
      (wrapper.find("#patient-document").element as HTMLInputElement).value
    ).toBe("123.456.789-01");

    await save(wrapper, "save-patient");

    expect(mocks.patients.update).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({ name: "Ana", document: "12345678901" })
    );
  });
});

describe("ModalProfessionalEdit", () => {
  it("sugere as especialidades da clínica e salva o registro", async () => {
    mocks.loadProfessionals.mockResolvedValue({
      items: [
        { specialty: "Pediatria" },
        { specialty: "Ortopedia" },
        { specialty: "Pediatria" },
        { specialty: "" }
      ],
      truncated: false
    });
    const { default: Modal } = await import("../ModalProfessionalEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Novo profissional" },
      global: { stubs }
    });
    await flushPromises();

    const specialty = wrapper.findComponent({ name: "QSelect" });
    const update = vi.fn();
    specialty.vm.$emit("filter", "", (fn: () => void) => {
      fn();
      update();
    });
    await flushPromises();
    expect(update).toHaveBeenCalled();
    expect(specialty.props("options")).toEqual(["Ortopedia", "Pediatria"]);

    // texto livre também vale
    specialty.vm.$emit("input-value", "Neurologia");
    await type(wrapper, "professional-name", "Dra. Helena");
    await type(wrapper, "professional-document", "12345678901");
    await type(wrapper, "professional-registration", "CRM 1234");
    await save(wrapper, "save-professional");

    expect(mocks.professionals.create).toHaveBeenCalledWith({
      name: "Dra. Helena",
      document: "12345678901",
      specialty: "Neurologia",
      registration_number: "CRM 1234",
      phone: undefined,
      email: undefined
    });
    expect(wrapper.text()).toContain("Criar agenda própria");
  });
});

describe("ModalProcedureEdit", () => {
  it("manda a duração como número", async () => {
    const { default: Modal } = await import("../ModalProcedureEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Novo procedimento" },
      global: { stubs }
    });

    await type(wrapper, "procedure-name", "Consulta");
    await type(wrapper, "procedure-duration", "40");
    await save(wrapper, "save-procedure");

    expect(mocks.procedures.create).toHaveBeenCalledWith({
      name: "Consulta",
      description: undefined,
      duration_minutes: 40
    });
    expect(wrapper.text()).toContain("Deixar disponível no link");
  });
});

describe("ModalExamEdit", () => {
  it("salva o exame (root)", async () => {
    const { default: Modal } = await import("../ModalExamEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Novo exame" },
      global: { stubs }
    });

    await type(wrapper, "exam-code", "40901220");
    await type(wrapper, "exam-name", "Ultrassom");
    await save(wrapper, "save-exam");

    expect(mocks.exams.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: "40901220", name: "Ultrassom" })
    );
  });

  it("em modo leitura só mostra os dados e Fechar", async () => {
    mocks.exams.getById.mockResolvedValue({
      data: { name: "Ultrassom", code: "40901220", tags: ["jejum"] },
      error: null
    });
    const { default: Modal } = await import("../ModalExamEdit.vue");
    const wrapper = mount(Modal, {
      props: { title: "Ultrassom", exam_id: "e1", readonly: true },
      global: { stubs }
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Catálogo TUSS mantido pela plataforma");
    expect(wrapper.find('[data-test="save-exam"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="close-exam"]').exists()).toBe(true);
    expect(wrapper.find("#exam-name").attributes()).toHaveProperty("readonly");
  });
});
