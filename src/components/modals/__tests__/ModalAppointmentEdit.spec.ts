import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  onDialogOK: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  getById: vi.fn(),
  loadScheduleSlots: vi.fn(),
  loadProfessionalOptions: vi.fn()
}));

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
    appointments: {
      create: mocks.create,
      update: mocks.update,
      getById: mocks.getById
    }
  }
}));

vi.mock("@/services/queries", () => ({
  loadScheduleSlots: mocks.loadScheduleSlots,
  loadProfessionalOptions: mocks.loadProfessionalOptions
}));

vi.mock("@/utils/toast", () => ({
  default: {
    removeAll: vi.fn(),
    successToasty: vi.fn(),
    warnToasty: vi.fn(),
    errorToasty: vi.fn()
  }
}));

const fieldStub = (name: string) => ({
  name,
  props: ["modelValue"],
  emits: ["update:model-value"],
  template: "<div />"
});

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
  QInput: { template: "<textarea />" },
  QCheckbox: { props: ["label"], template: "<label>{{ label }}</label>" },
  QIcon: { template: "<i />" },
  SelectField: fieldStub("SelectField"),
  DateField: fieldStub("DateField"),
  TimeField: fieldStub("TimeField")
};

const at = (hour: number, minute = 0, day = 14) =>
  new Date(2026, 11, day, hour, minute).toISOString();

const SLOTS = [
  {
    id: "s1",
    professionalId: "p1",
    startTime: at(9),
    endTime: at(9, 30),
    status: "AVAILABLE"
  },
  {
    id: "s2",
    professionalId: "p1",
    startTime: at(10),
    endTime: at(10, 30),
    status: "AVAILABLE",
    appointments: [{ id: "x", status: "SCHEDULED" }]
  },
  {
    id: "s3",
    professionalId: "p1",
    startTime: at(11),
    endTime: at(11, 30),
    status: "AVAILABLE",
    appointments: [{ id: "y", status: "cancelled" }]
  },
  {
    id: "s4",
    professionalId: "p1",
    startTime: at(12),
    endTime: at(12, 30),
    status: "BLOCKED"
  },
  {
    id: "s5",
    professionalId: "p2",
    startTime: at(13),
    endTime: at(13, 30),
    status: "AVAILABLE"
  },
  {
    id: "s6",
    professionalId: "p1",
    startTime: at(9, 0, 15),
    endTime: at(9, 30, 15),
    status: "AVAILABLE"
  }
];

async function mountModal(props: Record<string, unknown>) {
  const { default: Modal } =
    await import("@/components/modals/ModalAppointmentEdit.vue");
  const wrapper = mount(Modal, {
    props: { title: "Novo agendamento", ...props },
    global: { stubs }
  });
  await flushPromises();
  return wrapper;
}

const slotButtons = (wrapper: Awaited<ReturnType<typeof mountModal>>) =>
  wrapper.findAll('[data-test="slot"]');

describe("ModalAppointmentEdit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadScheduleSlots.mockResolvedValue(SLOTS);
    mocks.loadProfessionalOptions.mockResolvedValue([
      { id: "p1", name: "Dra. Ana" }
    ]);
    mocks.create.mockResolvedValue({});
  });

  it("mostra os horários do profissional no dia: bloqueado some, ativo riscado, cancelado livre", async () => {
    const wrapper = await mountModal({
      prefill: { professional_id: "p1", date: at(8) }
    });

    expect(wrapper.text()).toContain("Horários livres de Dra. Ana");
    expect(wrapper.text()).toContain("Riscado = ocupado");
    const buttons = slotButtons(wrapper);
    expect(buttons.map(button => button.text())).toEqual([
      "09:00",
      "10:00",
      "11:00"
    ]);
    expect(buttons[1]!.classes()).toContain("mk-slot--taken");
    expect(buttons[1]!.attributes("disabled")).toBeDefined();
    expect(buttons[2]!.attributes("disabled")).toBeUndefined();
  });

  it("subtítulo traz a clínica e a data", async () => {
    const wrapper = await mountModal({
      prefill: { professional_id: "p1", date: at(8) }
    });

    expect(wrapper.find(".mk-dialog__subtitle").text()).toMatch(
      /^Clínica Bem Estar · segunda-feira, 14\/12\/2026$/
    );
  });

  it("escolher um horário preenche início e fim e vai no payload", async () => {
    const wrapper = await mountModal({
      prefill: { professional_id: "p1", date: at(8) }
    });

    await slotButtons(wrapper)[2]!.trigger("click");
    expect(slotButtons(wrapper)[2]!.attributes("aria-pressed")).toBe("true");

    await wrapper.find('[data-test="save-appointment"]').trigger("click");
    await flushPromises();

    const payload = mocks.create.mock.calls[0]![0];
    expect(payload).toMatchObject({
      professional_id: "p1",
      schedule_slot_id: "s3",
      status: "SCHEDULED",
      start_time: at(11),
      end_time: at(11, 30)
    });
    expect(mocks.onDialogOK).toHaveBeenCalled();
  });

  it("editar a hora à mão solta o horário escolhido", async () => {
    const wrapper = await mountModal({
      prefill: { professional_id: "p1", date: at(8) }
    });
    await slotButtons(wrapper)[0]!.trigger("click");

    wrapper
      .findAllComponents({ name: "TimeField" })[0]!
      .vm.$emit("update:model-value", new Date(2026, 11, 14, 9, 15));
    await flushPromises();

    expect(slotButtons(wrapper)[0]!.attributes("aria-pressed")).toBe("false");
  });

  it("na edição, o horário do próprio agendamento não aparece ocupado", async () => {
    // O service entrega o agendamento já em snake_case (normalizeAppointment).
    mocks.getById.mockResolvedValue({
      data: {
        id: "x",
        professional_id: "p1",
        patient_id: "pa1",
        status: "SCHEDULED",
        schedule_slot_id: "s2",
        start_time: at(10),
        end_time: at(10, 30)
      },
      error: null
    });

    const wrapper = await mountModal({
      title: "Editar agendamento",
      appointment_id: "x"
    });

    const own = slotButtons(wrapper)[1]!;
    expect(own.classes()).not.toContain("mk-slot--taken");
    expect(own.attributes("aria-pressed")).toBe("true");
  });

  it("sem profissional, pede para escolher um", async () => {
    const wrapper = await mountModal({});

    expect(slotButtons(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain(
      "Escolha um profissional para ver os horários livres."
    );
  });

  it("Avisar pelo WhatsApp aparece como Em breve", async () => {
    const wrapper = await mountModal({});

    expect(wrapper.text()).toContain("Avisar o paciente pelo WhatsApp");
    expect(wrapper.text()).toContain("Em breve");
  });
});
