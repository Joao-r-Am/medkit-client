import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { currentRouteMock } from "@/__tests__/setup";
import type {
  SchedulingContext,
  SchedulingContextAppointment
} from "@/interfaces/public-scheduling";

const api = vi.hoisted(() => ({
  context: vi.fn(),
  professionals: vi.fn(),
  procedures: vi.fn(),
  availability: vi.fn(),
  identify: vi.fn(),
  register: vi.fn(),
  createAppointment: vi.fn(),
  cancel: vi.fn(),
  pdfUrl: vi.fn(() => "pdf"),
  icsUrl: vi.fn(() => "ics")
}));

vi.mock("@/services/public-scheduling", () => ({ default: api }));
vi.mock("@/utils/toast", () => ({ default: { errorToasty: vi.fn() } }));

/** O passo de identificação tem teste próprio de UI; aqui só avança. */
vi.mock("@/components/scheduling/SchedulingIdentify.vue", () => ({
  default: defineComponent({
    name: "SchedulingIdentify",
    emits: ["identified"],
    template:
      "<button data-test=\"identify-stub\" @click=\"$emit('identified', 'pat-1')\">identificar</button>"
  })
}));

const stubs = {
  QBtn: {
    template:
      '<button v-bind="$attrs" :disabled="disable" @click="$emit(\'click\')">{{ label }}<slot /></button>',
    props: ["label", "disable", "loading", "icon", "iconRight", "color"],
    emits: ["click"]
  },
  QIcon: { template: "<span />" },
  QSkeleton: { template: '<div class="skeleton" />' },
  QSpinner: { template: "<div />" }
};

const clinic = { id: "c-1", name: "Clínica Sol", phone: "(11) 4000-0000" };

function buildContext(
  overrides: Partial<SchedulingContext> = {}
): SchedulingContext {
  return {
    clinic,
    expires_at: "2026-12-31T00:00:00.000Z",
    allowed_professionals: null,
    allowed_procedures: null,
    allowed_exams: null,
    patient: null,
    appointment: null,
    ...overrides
  };
}

const appointment: SchedulingContextAppointment = {
  id: "ap-1",
  professional_id: "pro-1",
  exam_id: null,
  procedure_id: "proc-1",
  schedule_slot_id: "slot-1",
  start_time: "2026-12-21T13:00:00.000Z",
  end_time: "2026-12-21T13:30:00.000Z",
  status: "SCHEDULED",
  notes: null,
  ics_url: "ics",
  cancel_url: "cancel"
};

async function mountPage() {
  const { default: Page } = await import("@/pages/to-schedule/[token].vue");
  const wrapper = mount(Page, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

describe("pages/to-schedule", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentRouteMock.value = {
      path: "/to-schedule/tok-1",
      params: { token: "tok-1" }
    } as typeof currentRouteMock.value;
  });

  it("mostra o link como inválido quando a API responde 404", async () => {
    api.context.mockRejectedValue({ response: { status: 404, data: {} } });
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="schedule-fatal"]').exists()).toBe(true);
    expect(wrapper.text()).toContain("Este link é inválido");
  });

  it("mostra o link como expirado quando a API responde 410", async () => {
    api.context.mockRejectedValue({
      response: { status: 410, data: { code: "TOKEN_EXPIRED" } }
    });
    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("expirou ou já foi utilizado");
  });

  it("começa pelo agendamento quando o link ainda não foi usado", async () => {
    api.context.mockResolvedValue(buildContext());
    const wrapper = await mountPage();

    expect(wrapper.text()).toContain("Clínica Sol");
    expect(wrapper.find('[data-test="identify-stub"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="manage-summary"]').exists()).toBe(false);
  });

  it("mostra o horário marcado quando o link já tem agendamento", async () => {
    api.context.mockResolvedValue(buildContext({ appointment }));
    const wrapper = await mountPage();

    const summary = wrapper.find('[data-test="manage-summary"]');
    expect(summary.exists()).toBe(true);
    expect(summary.text()).toContain("Clínica Sol");
    expect(summary.text()).toContain("Agendado");
  });
});

describe("SchedulingBooking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.professionals.mockResolvedValue([
      { id: "pro-1", name: "Dra. Ana Lima", specialty: "Dermatologia" },
      { id: "pro-2", name: "Dr. Bruno Reis" }
    ]);
    api.procedures.mockResolvedValue({
      procedures: [
        { id: "proc-1", name: "Consulta", duration_minutes: 30 },
        { id: "proc-2", name: "Retorno" }
      ],
      exams: [{ id: "exam-1", name: "Hemograma" }]
    });
    api.availability.mockResolvedValue([
      {
        date: "2026-12-21",
        slots: [
          {
            schedule_slot_id: "slot-1",
            start_time: "2026-12-21T13:00:00.000Z",
            end_time: "2026-12-21T13:30:00.000Z"
          },
          {
            schedule_slot_id: "slot-2",
            start_time: "2026-12-21T14:00:00.000Z",
            end_time: "2026-12-21T14:30:00.000Z"
          }
        ]
      }
    ]);
  });

  async function mountBooking() {
    const { default: Booking } =
      await import("@/components/scheduling/SchedulingBooking.vue");
    return mount(Booking, {
      props: { token: "tok-1", context: buildContext() },
      global: { stubs }
    });
  }

  async function walkToConfirm() {
    const wrapper = await mountBooking();
    await wrapper.find('[data-test="identify-stub"]').trigger("click");
    await flushPromises();

    await wrapper
      .findAll('[data-test="professional-option"]')[0]!
      .trigger("click");
    await wrapper.find('[data-test="professional-continue"]').trigger("click");
    await flushPromises();

    await wrapper
      .findAll('[data-test="procedure-option"]')[0]!
      .trigger("click");
    await wrapper.find('[data-test="service-continue"]').trigger("click");
    await flushPromises();

    await wrapper.findAll('[data-test="slot-option"]')[1]!.trigger("click");
    await wrapper.find('[data-test="slot-continue"]').trigger("click");
    return wrapper;
  }

  it("percorre profissional, serviço e horário e envia o agendamento", async () => {
    api.createAppointment.mockResolvedValue({
      appointment: { id: "ap-9" },
      ics_url: "ics",
      cancel_url: "cancel"
    });
    const wrapper = await walkToConfirm();

    expect(api.procedures).toHaveBeenCalledWith("tok-1", "pro-1");
    expect(api.availability).toHaveBeenCalledWith(
      "tok-1",
      expect.objectContaining({
        professional_id: "pro-1",
        procedure_id: "proc-1"
      })
    );
    const summary = wrapper.find('[data-test="booking-summary"]');
    expect(summary.text()).toContain("Dra. Ana Lima");
    expect(summary.text()).toContain("Consulta");

    await wrapper.find('[data-test="book"]').trigger("click");
    await flushPromises();

    expect(api.createAppointment).toHaveBeenCalledWith(
      "tok-1",
      expect.any(String),
      {
        professional_id: "pro-1",
        schedule_slot_id: "slot-2",
        start_time: "2026-12-21T14:00:00.000Z",
        end_time: "2026-12-21T14:30:00.000Z",
        procedure_id: "proc-1"
      }
    );
    expect(wrapper.find('[data-test="booking-done"]').exists()).toBe(true);
  });

  it("volta para os horários quando o escolhido acabou de ser ocupado", async () => {
    api.createAppointment.mockRejectedValue({
      response: { status: 409, data: { code: "SLOT_TAKEN" } }
    });
    const wrapper = await walkToConfirm();

    await wrapper.find('[data-test="book"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-test="booking-summary"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-test="slot-option"]')).toHaveLength(2);
    expect(wrapper.text()).toContain("acabou de ser ocupado");
    expect(api.availability).toHaveBeenCalledTimes(2);
  });

  it("avisa quando o profissional não tem horários", async () => {
    api.availability.mockResolvedValue([]);
    const wrapper = await mountBooking();
    await wrapper.find('[data-test="identify-stub"]').trigger("click");
    await flushPromises();
    await wrapper
      .findAll('[data-test="professional-option"]')[0]!
      .trigger("click");
    await wrapper.find('[data-test="professional-continue"]').trigger("click");
    await flushPromises();
    await wrapper.findAll('[data-test="exam-option"]')[0]!.trigger("click");
    await wrapper.find('[data-test="service-continue"]').trigger("click");
    await flushPromises();

    expect(api.availability).toHaveBeenCalledWith(
      "tok-1",
      expect.objectContaining({ exam_id: "exam-1" })
    );
    expect(wrapper.find('[data-test="no-slots"]').exists()).toBe(true);
  });
});

describe("SchedulingIdentify", () => {
  const QInputStub = {
    template:
      '<input v-bind="$attrs" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    props: ["modelValue", "errorMessage", "error"],
    emits: ["update:modelValue"]
  };
  const QFormStub = {
    template:
      "<form @submit.prevent=\"$emit('submit', $event)\"><slot /></form>",
    emits: ["submit"]
  };

  async function mountIdentify() {
    const { default: Identify } = await vi.importActual<{
      default: object;
    }>("@/components/scheduling/SchedulingIdentify.vue");
    return mount(Identify, {
      props: { token: "tok-1" },
      global: {
        stubs: {
          ...stubs,
          QInput: QInputStub,
          QForm: QFormStub,
          AvatarInitials: { template: "<span />" }
        }
      }
    });
  }

  beforeEach(() => vi.clearAllMocks());

  it("não chama a API com CPF inválido", async () => {
    const wrapper = await mountIdentify();
    await wrapper.find('[data-test="identify-cpf"]').setValue("111.111.111-11");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.identify).not.toHaveBeenCalled();
  });

  it("dá boas-vindas ao paciente já cadastrado e segue com o id dele", async () => {
    api.identify.mockResolvedValue({
      exists: true,
      patient: {
        id: "pat-7",
        name_masked: "Mar** S***",
        birth_date_masked: null
      }
    });
    const wrapper = await mountIdentify();
    await wrapper.find('[data-test="identify-cpf"]').setValue("529.982.247-25");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.identify).toHaveBeenCalledWith("tok-1", "52998224725");
    expect(wrapper.find('[data-test="welcome-patient"]').text()).toContain(
      "Mar** S***"
    );
    await wrapper.find('[data-test="welcome-continue"]').trigger("click");
    expect(wrapper.emitted("identified")).toEqual([["pat-7"]]);
  });
});
