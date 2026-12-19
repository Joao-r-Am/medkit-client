import { flushPromises, mount } from "@vue/test-utils";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from "vitest";
import { pushMock } from "@/__tests__/setup";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  dialogMock: vi.fn(),
  onOkMock: vi.fn(),
  loadDayAppointments: vi.fn(),
  loadAppointmentsRange: vi.fn(),
  countAppointments: vi.fn(),
  loadAllScheduleSlots: vi.fn(),
  loadPatientsSince: vi.fn(),
  loadSchedulingInvites: vi.fn(),
  invalidate: vi.fn()
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({
    dialog: mocks.dialogMock,
    notify: vi.fn(),
    screen: { width: 1200 }
  })
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: { activeContext: { clinic_id: "c1", clinic: { name: "Clínica" } } },
    can: (code: string) => mocks.permissions.includes(code),
    $reset: vi.fn()
  })
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    state: { currentUser: { name: "Maria Silva" } },
    cleanCurrentUser: vi.fn()
  })
}));

vi.mock("@/services/queries", () => ({
  loadDayAppointments: mocks.loadDayAppointments,
  loadAppointmentsRange: mocks.loadAppointmentsRange,
  countAppointments: mocks.countAppointments,
  loadAllScheduleSlots: mocks.loadAllScheduleSlots,
  loadPatientsSince: mocks.loadPatientsSince,
  loadSchedulingInvites: mocks.loadSchedulingInvites,
  invalidate: mocks.invalidate,
  isStaleError: () => false,
  prefetchRoute: vi.fn().mockResolvedValue(undefined)
}));

// O ApexCharts desenha em SVG medindo o DOM: fora do escopo deste teste.
vi.mock("vue3-apexcharts", () => ({
  default: { name: "VueApexCharts", template: '<div class="apex-stub" />' }
}));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: { template: "<div><slot /></div>", props: ["title"] }
}));
vi.mock("@/components/modals/ModalAppointmentEdit.vue", () => ({
  default: { name: "ModalAppointmentEdit" }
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
  QBtnToggle: {
    props: ["modelValue", "options"],
    emits: ["update:modelValue"],
    template: `
      <div>
        <button
          v-for="option in options"
          :key="option.value"
          :data-test="'period-' + option.value"
          @click="$emit('update:modelValue', option.value)"
        >{{ option.label }}</button>
      </div>
    `
  },
  QIcon: { template: "<i />" },
  QSkeleton: { template: '<div class="skeleton" />' },
  QLinearProgress: { template: '<div class="progress" />' }
};

function appointment(
  id: string,
  start: string,
  status: string,
  extra: Record<string, unknown> = {}
) {
  return {
    id,
    status,
    start_time: start,
    end_time: start,
    professional_id: "pro1",
    procedure_id: "proc1",
    patient: { name: `Paciente ${id}` },
    professional: { name: "Dra. Ana" },
    procedure: { name: "Consulta" },
    ...extra
  };
}

const TODAY = [
  appointment("1", "2026-12-16T10:00:00", "CONFIRMED"),
  appointment("2", "2026-12-16T11:00:00", "SCHEDULED"),
  appointment("3", "2026-12-16T12:00:00", "COMPLETED"),
  appointment("4", "2026-12-16T13:00:00", "CANCELLED")
];

async function mountHome() {
  const { default: HomePage } = await import("@/pages/index.vue");
  const wrapper = mount(HomePage, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

function tile(wrapper: Awaited<ReturnType<typeof mountHome>>, key: string) {
  return wrapper.find(`[data-test="home-tile-${key}"]`);
}

describe("pages/index (Home)", () => {
  // A primeira importação da página (com os gráficos) é lenta com a suíte
  // inteira rodando em paralelo: paga uma vez aqui, com prazo maior.
  beforeAll(async () => {
    await import("@/pages/index.vue");
  }, 30_000);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 16, 9, 0, 0));

    mocks.permissions = [
      "appointments.read",
      "appointments.write",
      "patients.read",
      "schedule.read",
      "scheduling_invites.read",
      "scheduling_invites.write"
    ];
    mocks.dialogMock.mockReturnValue({ onOk: mocks.onOkMock });
    mocks.loadDayAppointments.mockResolvedValue(TODAY);
    mocks.loadAppointmentsRange.mockResolvedValue({
      items: [
        ...TODAY,
        appointment("5", "2026-12-01T09:00:00", "COMPLETED", {
          professional_id: "pro2",
          professional: { name: "Dr. Bruno" }
        })
      ],
      truncated: false
    });
    mocks.countAppointments.mockResolvedValue(4);
    mocks.loadAllScheduleSlots.mockResolvedValue({
      items: [
        {
          id: "s1",
          start_time: "2026-12-10T09:00:00",
          appointments: [{ deletedAt: null }]
        },
        { id: "s2", start_time: "2026-12-11T09:00:00", appointments: [] }
      ],
      truncated: false
    });
    mocks.loadPatientsSince.mockResolvedValue({
      created: [
        { id: "p1", name: "Larissa", created_at: "2026-12-05T10:00:00" },
        { id: "p2", name: "Antiga", created_at: "2026-01-05T10:00:00" }
      ],
      total: 61
    });
    mocks.loadSchedulingInvites.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("cumprimenta pelo primeiro nome conforme a hora", async () => {
    const wrapper = await mountHome();
    expect(wrapper.find("h1").text()).toBe("Bom dia, Maria");
    expect(wrapper.text()).toContain("3 atendimentos hoje");
  });

  it("calcula os indicadores do período", async () => {
    const wrapper = await mountHome();

    // 5 agendamentos no período contra 4 no anterior → +25%
    expect(tile(wrapper, "total").text()).toContain("5");
    expect(tile(wrapper, "total").text()).toContain("+25%");
    expect(tile(wrapper, "total").text()).toContain("30 dias anteriores (4)");
    expect(tile(wrapper, "occupancy").text()).toContain("50%");
    expect(tile(wrapper, "occupancy").text()).toContain(
      "1 de 2 horários preenchidos"
    );
    expect(tile(wrapper, "cancelled").text()).toContain("20%");
    expect(tile(wrapper, "cancelled").text()).toContain("1 de 5 agendamentos");
    expect(tile(wrapper, "patients").text()).toContain("1");
    expect(tile(wrapper, "patients").text()).toContain("61 pacientes na base");
  });

  it("monta rankings e mostra os gráficos", async () => {
    const wrapper = await mountHome();

    expect(wrapper.text()).toContain("Por profissional");
    expect(wrapper.text()).toContain("Dra. Ana");
    expect(wrapper.text()).toContain("Dr. Bruno");
    expect(wrapper.text()).toContain("Mais agendados");
    expect(wrapper.findAll(".apex-stub")).toHaveLength(3);
  });

  it("trocar o período recarrega com o novo intervalo", async () => {
    const wrapper = await mountHome();
    mocks.loadAppointmentsRange.mockClear();

    await wrapper.find('[data-test="period-7d"]').trigger("click");
    await flushPromises();

    const [range] = mocks.loadAppointmentsRange.mock.calls[0]! as [
      { from: Date; to: Date }
    ];
    expect(range.from).toEqual(new Date(2026, 11, 10));
    expect(tile(wrapper, "total").text()).toContain("7 dias anteriores");
  });

  it("lista a agenda de hoje e os avisos", async () => {
    const wrapper = await mountHome();

    const rows = wrapper.findAll('[data-test="home-appointment"]');
    expect(rows).toHaveLength(4);
    expect(rows[0]!.text()).toContain("Dra. Ana · Consulta");

    // A mesma lista mockada serve de agenda de amanhã: 1 agendado sem confirmar
    expect(wrapper.find('[data-test="dash-attention-tomorrow"]').text()).toBe(
      "1 agendamento de amanhã ainda sem confirmação"
    );
  });

  it("sem permissões esconde indicadores, gráficos e ações", async () => {
    mocks.permissions = ["patients.read"];
    const wrapper = await mountHome();

    expect(tile(wrapper, "total").exists()).toBe(false);
    expect(tile(wrapper, "occupancy").exists()).toBe(false);
    expect(tile(wrapper, "patients").exists()).toBe(true);
    expect(wrapper.find(".apex-stub").exists()).toBe(false);
    expect(wrapper.find('[data-test="home-new-appointment"]').exists()).toBe(
      false
    );
    expect(mocks.loadAppointmentsRange).not.toHaveBeenCalled();
    expect(mocks.loadDayAppointments).not.toHaveBeenCalled();
    expect(mocks.loadAllScheduleSlots).not.toHaveBeenCalled();
  });

  it("agenda vazia mostra o estado vazio", async () => {
    mocks.loadDayAppointments.mockResolvedValue([]);
    const wrapper = await mountHome();

    expect(wrapper.text()).toContain("Nenhum atendimento marcado para hoje.");
  });

  it("abrir um agendamento usa o modal de edição e recarrega ao salvar", async () => {
    const wrapper = await mountHome();

    await wrapper.find('[data-test="home-appointment"]').trigger("click");

    expect(mocks.dialogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        componentProps: { title: "Editar Agendamento", appointment_id: "1" }
      })
    );

    const saved = mocks.onOkMock.mock.calls[0]![0] as () => void;
    mocks.loadAppointmentsRange.mockClear();
    saved();
    await flushPromises();

    expect(mocks.invalidate).toHaveBeenCalledWith("appointments");
    expect(mocks.loadAppointmentsRange).toHaveBeenCalledTimes(1);
  });

  it("'Ver agendamentos' leva à agenda", async () => {
    const wrapper = await mountHome();

    await wrapper.find('[data-test="dash-attention-action"]').trigger("click");

    expect(pushMock).toHaveBeenCalledWith("/appointments");
  });
});
