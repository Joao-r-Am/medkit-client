import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  screenWidth: 1280,
  query: {} as Record<string, string>,
  routerReplace: vi.fn(),
  dialog: vi.fn(),
  loadAgenda: vi.fn(),
  loadProfessionalOptions: vi.fn(),
  loadScheduleSlots: vi.fn(),
  invalidate: vi.fn()
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({
    dialog: mocks.dialog,
    notify: vi.fn(),
    screen: { width: mocks.screenWidth }
  })
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ replace: mocks.routerReplace, push: vi.fn() }),
  useRoute: () => ({ path: "/appointments", query: mocks.query })
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: { activeContext: { clinic_id: "c1", clinic: { name: "Clínica" } } },
    can: (code: string) => mocks.permissions.includes(code),
    $reset: vi.fn()
  })
}));

vi.mock("@/services", () => ({
  default: { appointments: { destroy: vi.fn() } }
}));

vi.mock("@/services/queries", async importOriginal => {
  const actual = await importOriginal<typeof import("@/services/queries")>();
  return {
    ...actual,
    invalidate: mocks.invalidate,
    loadAgenda: mocks.loadAgenda,
    loadProfessionalOptions: mocks.loadProfessionalOptions,
    loadScheduleSlots: mocks.loadScheduleSlots
  };
});

vi.mock("@/utils/confirm", () => ({ confirmDelete: vi.fn() }));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: { template: "<div><slot /></div>", props: ["title", "fit"] }
}));
vi.mock("@/components/modals/ModalAppointmentEdit.vue", () => ({
  default: { name: "ModalAppointmentEdit" }
}));
vi.mock("@/components/modals/ModalInviteCreate.vue", () => ({
  default: { name: "ModalInviteCreate" }
}));
vi.mock("@/components/tables/AppointmentsTable.vue", () => ({
  default: {
    name: "AppointmentsTable",
    props: ["appointments", "loading", "canWrite"],
    template:
      '<ul data-test="table"><li v-for="a in appointments" :key="a.id" class="table-row">{{ a.patient?.name }}</li></ul>'
  }
}));
vi.mock("@/components/calendar/AgendaCalendar.vue", () => ({
  parseCalendarView: (value: unknown) =>
    ["mes", "semana", "dia", "lista"].includes(String(value)) ? value : null,
  default: {
    name: "AgendaCalendar",
    props: ["appointments", "slots", "canWrite", "initialView"],
    emits: ["rangeChange", "viewChange", "create", "createFromSlot", "edit"],
    template:
      '<div data-test="calendar" :data-initial-view="String(initialView)" />'
  }
}));
vi.mock("@/components/filters/FilterDoctor.vue", () => ({
  default: {
    name: "FilterDoctor",
    props: ["modelValue", "professionals"],
    template: "<div />"
  }
}));
vi.mock("@/components/filters/FilterDateRange.vue", () => ({
  default: {
    name: "FilterDateRange",
    props: ["modelValue"],
    template: "<div />"
  }
}));

const stubs = {
  QBtn: {
    props: ["label"],
    emits: ["click"],
    template: "<button @click=\"$emit('click')\">{{ label }}</button>"
  },
  QBtnToggle: {
    props: ["modelValue", "options"],
    emits: ["update:model-value"],
    template:
      '<div data-test="views"><button v-for="o in options" :key="o.value" :data-view="o.value" :aria-pressed="o.value === modelValue" @click="$emit(\'update:model-value\', o.value)">{{ o.label }}</button></div>'
  },
  QInput: {
    props: ["modelValue"],
    emits: ["update:model-value"],
    template:
      '<input data-test="search" :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" />'
  },
  QIcon: { template: "<i />" },
  QDialog: { template: "<div><slot /></div>" }
};

const APPOINTMENTS = [
  { id: "1", status: "SCHEDULED", patient: { name: "Ana Souza" } },
  { id: "2", status: "confirmed", patient: { name: "Bruno Lima" } },
  { id: "3", status: "CANCELLED", patient: { name: "Ânia Prado" } }
];

async function mountPage() {
  const { default: Page } = await import("@/pages/appointments.vue");
  const wrapper = mount(Page, { global: { stubs } });
  await flushPromises();
  return wrapper;
}

const rows = (wrapper: Awaited<ReturnType<typeof mountPage>>) =>
  wrapper.findAll(".table-row").map(row => row.text());

describe("pages/appointments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions = [
      "appointments.read",
      "appointments.write",
      "scheduling_invites.write"
    ];
    mocks.screenWidth = 1280;
    mocks.query = {};
    mocks.loadAgenda.mockResolvedValue({
      items: APPOINTMENTS,
      truncated: false
    });
    mocks.loadProfessionalOptions.mockResolvedValue([]);
    mocks.loadScheduleSlots.mockResolvedValue([]);
  });

  it("abre na Tabela com a semana corrente e a frase-resumo", async () => {
    const wrapper = await mountPage();

    expect(mocks.loadAgenda).toHaveBeenCalledTimes(1);
    const query = mocks.loadAgenda.mock.calls[0]![0];
    expect(query.from.getDay()).toBe(1); // segunda
    expect(query.to.getHours()).toBe(23); // fim do domingo, não meia-noite
    expect(rows(wrapper)).toEqual(["Ana Souza", "Bruno Lima", "Ânia Prado"]);
    expect(wrapper.find('[data-test="agenda-summary"]').text()).toMatch(
      /^3 agendamentos (entre|em) /
    );
    expect(wrapper.find('[data-test="calendar"]').exists()).toBe(false);
  });

  it("chips de status e busca filtram localmente (sem acento e com legado em minúsculas)", async () => {
    const wrapper = await mountPage();

    const chip = wrapper
      .findAll("button.mk-chip")
      .find(button => button.text() === "Confirmado")!;
    await chip.trigger("click");
    expect(rows(wrapper)).toEqual(["Bruno Lima"]);
    expect(chip.attributes("aria-pressed")).toBe("true");

    await wrapper
      .findAll("button.mk-chip")
      .find(button => button.text() === "Todos")!
      .trigger("click");
    await wrapper.find('[data-test="search"]').setValue("ania");
    expect(rows(wrapper)).toEqual(["Ânia Prado"]);
    expect(wrapper.find('[data-test="agenda-summary"]').text()).toMatch(
      /^1 agendamento /
    );
    // nada disso vai para a API
    expect(mocks.loadAgenda).toHaveBeenCalledTimes(1);
  });

  it("Limpar filtros volta tudo", async () => {
    const wrapper = await mountPage();
    await wrapper.find('[data-test="search"]').setValue("bruno");
    expect(rows(wrapper)).toEqual(["Bruno Lima"]);

    const clear = wrapper
      .findAll("button")
      .find(button => button.text() === "Limpar filtros")!;
    await clear.trigger("click");

    expect(rows(wrapper)).toHaveLength(3);
  });

  it("só há Tabela e Calendário; trocar de vista atualiza a URL", async () => {
    const wrapper = await mountPage();

    expect(
      wrapper.findAll('[data-test="agenda-view"] button').map(b => b.text())
    ).toEqual(["Tabela", "Calendário"]);

    await wrapper.find('[data-view="calendario"]').trigger("click");
    expect(mocks.routerReplace).toHaveBeenCalledWith({
      query: { view: "calendario", cal: undefined }
    });
    expect(wrapper.find('[data-test="calendar"]').exists()).toBe(true);

    await wrapper.find('[data-view="tabela"]').trigger("click");
    expect(mocks.routerReplace).toHaveBeenLastCalledWith({
      query: { view: undefined, cal: undefined }
    });
  });

  it("a visão do calendário vem da URL e volta para ela", async () => {
    mocks.query = { view: "calendario", cal: "mes" };
    const wrapper = await mountPage();
    const calendar = wrapper.find('[data-test="calendar"]');

    expect(calendar.attributes("data-initial-view")).toBe("mes");

    wrapper
      .findComponent({ name: "AgendaCalendar" })
      .vm.$emit("viewChange", "dia");
    expect(mocks.routerReplace).toHaveBeenLastCalledWith({
      query: { view: "calendario", cal: "dia" }
    });
  });

  it("link antigo ?view=semana abre o calendário na visão Semana", async () => {
    mocks.query = { view: "semana" };
    const wrapper = await mountPage();

    expect(
      wrapper.find('[data-view="calendario"]').attributes("aria-pressed")
    ).toBe("true");
    expect(
      wrapper.find('[data-test="calendar"]').attributes("data-initial-view")
    ).toBe("semana");
  });

  it("o calendário carrega o período que ele mostra, sem a frase-resumo", async () => {
    mocks.query = { view: "calendario" };
    const wrapper = await mountPage();
    const week = {
      from: new Date(2026, 11, 14),
      to: new Date(2026, 11, 20, 23, 59, 59, 999)
    };

    wrapper
      .findComponent({ name: "AgendaCalendar" })
      .vm.$emit("rangeChange", week);
    await flushPromises();

    expect(mocks.loadAgenda).toHaveBeenLastCalledWith({
      professionalIds: [],
      ...week
    });
    // o período já aparece no cabeçalho do calendário
    expect(wrapper.find('[data-test="agenda-summary"]').exists()).toBe(false);
  });

  it("sem permissão de escrita, sem os botões de criar e convidar", async () => {
    mocks.permissions = ["appointments.read"];
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="agenda-new"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="agenda-invite"]').exists()).toBe(false);
    expect(
      wrapper.findComponent({ name: "AppointmentsTable" }).props("canWrite")
    ).toBe(false);
  });

  it("Novo agendamento abre o modal e salvar recarrega a agenda", async () => {
    let onOk: (() => void) | undefined;
    mocks.dialog.mockReturnValue({
      onOk: (callback: () => void) => {
        onOk = callback;
      }
    });
    const wrapper = await mountPage();

    await wrapper.find('[data-test="agenda-new"]').trigger("click");
    expect(mocks.dialog.mock.calls[0]![0].component.name).toBe(
      "ModalAppointmentEdit"
    );

    onOk!();
    await flushPromises();
    expect(mocks.invalidate).toHaveBeenCalledWith("appointments");
    expect(mocks.invalidate).toHaveBeenCalledWith("scheduleSlots");
    expect(mocks.loadAgenda).toHaveBeenCalledTimes(2);
  });

  it("no celular os filtros ficam atrás do botão Filtros", async () => {
    mocks.screenWidth = 390;
    const wrapper = await mountPage();

    const button = wrapper.find('[data-test="agenda-filters-open"]');
    expect(button.text()).toBe("Filtros");
    // o toolbar não mostra os chips; eles estão na folha
    expect(
      wrapper.find(".mk-list-toolbar").findAll("button.mk-chip")
    ).toHaveLength(0);

    await wrapper.find('[data-test="search"]').setValue("ana");
    expect(wrapper.find('[data-test="agenda-filters-open"]').text()).toBe(
      "Filtros (1)"
    );
  });

  it("erro ao carregar mostra o aviso com Tentar de novo", async () => {
    mocks.loadAgenda.mockRejectedValue(new Error("500"));
    const wrapper = await mountPage();

    expect(wrapper.find('[data-test="agenda-error"]').exists()).toBe(true);
  });
});
