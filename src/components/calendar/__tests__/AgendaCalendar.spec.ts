import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import type {
  CalendarAppointment,
  CalendarSlot
} from "@/components/calendar/calendar.types";

/*
 * O FullCalendar vira um stub que guarda as opções recebidas: os testes
 * chamam os callbacks (eventClick, dateClick, datesSet) como ele chamaria.
 */
const mocks = vi.hoisted(() => ({
  options: null as null | Record<string, unknown>,
  width: 1200,
  controller: null as null | {
    view:
      | {
          type: string;
          title: string;
          currentStart?: Date;
          currentEnd?: Date;
        }
      | undefined;
    getDate: ReturnType<typeof vi.fn>;
    today: ReturnType<typeof vi.fn>;
    prev: ReturnType<typeof vi.fn>;
    next: ReturnType<typeof vi.fn>;
    changeView: ReturnType<typeof vi.fn>;
    gotoDate: ReturnType<typeof vi.fn>;
  }
}));

vi.mock("@fullcalendar/vue3", () => ({
  default: {
    name: "FullCalendar",
    props: ["options"],
    setup(props: { options: Record<string, unknown> }) {
      return () => {
        mocks.options = props.options;
        return null;
      };
    }
  },
  useCalendarController: () => mocks.controller
}));
vi.mock("@fullcalendar/vue3/daygrid", () => ({ default: { name: "daygrid" } }));
vi.mock("@fullcalendar/vue3/timegrid", () => ({
  default: { name: "timegrid" }
}));
vi.mock("@fullcalendar/vue3/list", () => ({ default: { name: "list" } }));
vi.mock("@fullcalendar/vue3/interaction", () => ({
  default: { name: "interaction" }
}));
vi.mock("@fullcalendar/vue3/themes/breezy", () => ({
  default: { name: "breezy" }
}));
vi.mock("@fullcalendar/vue3/locales/pt-br", () => ({
  default: { code: "pt-br" }
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({ screen: { width: mocks.width } })
}));

const stubs = {
  QBtn: {
    props: ["label", "ariaLabel"],
    emits: ["click"],
    template:
      '<button type="button" :aria-label="ariaLabel" @click="$emit(\'click\')">{{ label }}<slot /></button>'
  },
  QMenu: {
    props: ["modelValue"],
    template: '<div class="q-menu-stub"><slot /></div>'
  },
  MiniMonth: {
    name: "MiniMonth",
    props: ["selected", "range", "touch"],
    emits: ["select"],
    template: '<div data-test="mini-month" />'
  },
  QBtnToggle: {
    props: ["modelValue", "options"],
    emits: ["update:model-value"],
    template:
      '<div data-test="views"><button v-for="o in options" :key="o.value" :data-view="o.value" :aria-pressed="String(o.value === modelValue)" @click="$emit(\'update:model-value\', o.value)">{{ o.label }}</button></div>'
  }
};

const PRO_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

const appointment: CalendarAppointment = {
  id: "a1",
  startTime: new Date(2026, 11, 18, 9).toISOString(),
  endTime: new Date(2026, 11, 18, 9, 45).toISOString(),
  status: "SCHEDULED",
  patient: { name: "Ana Souza" },
  professional: { id: PRO_ID, name: "Dra. Mariana" }
};

const freeSlot: CalendarSlot = {
  id: "s1",
  professionalId: PRO_ID,
  startTime: new Date(2026, 11, 18, 11).toISOString(),
  endTime: new Date(2026, 11, 18, 11, 30).toISOString(),
  status: "AVAILABLE",
  appointments: []
};

let wrapper: VueWrapper | undefined;

async function mountCalendar(props: Record<string, unknown> = {}) {
  const { default: AgendaCalendar } =
    await import("@/components/calendar/AgendaCalendar.vue");
  wrapper = mount(AgendaCalendar, {
    props: { appointments: [appointment], slots: [freeSlot], ...props },
    global: { stubs }
  });
  await flushPromises();
  return wrapper;
}

type Callback = (info: unknown) => void;

function option<T = unknown>(name: string): T {
  return mocks.options![name] as T;
}

function setView(type: string, title = "") {
  mocks.controller!.view = { type, title };
}

beforeEach(() => {
  mocks.options = null;
  mocks.width = 1200;
  mocks.controller = reactive({
    view: undefined,
    getDate: vi.fn(() => new Date(2026, 11, 16)),
    today: vi.fn(),
    prev: vi.fn(),
    next: vi.fn(),
    changeView: vi.fn(),
    gotoDate: vi.fn()
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("AgendaCalendar", () => {
  it("abre na Semana no desktop, sem barra própria do FullCalendar", async () => {
    await mountCalendar();

    expect(option("initialView")).toBe("timeGridWeek");
    expect(option("headerToolbar")).toBe(false);
    expect(option("editable")).toBe(false);
    expect(option("firstDay")).toBe(1);
  });

  it("no celular abre na Lista e a semana vira 3 dias", async () => {
    mocks.width = 390;
    const calendar = await mountCalendar();

    expect(option("initialView")).toBe("listWeek");
    expect(calendar.find('[data-view="semana"]').text()).toBe("3 dias");

    await calendar.find('[data-view="semana"]').trigger("click");
    expect(mocks.controller!.changeView).toHaveBeenCalledWith(
      "timeGridThreeDay"
    );
  });

  it("a visão da URL vence o padrão", async () => {
    await mountCalendar({ initialView: "mes" });
    expect(option("initialView")).toBe("dayGridMonth");
  });

  it("cabeçalho mostra o título da visão e navega pelo controlador", async () => {
    const calendar = await mountCalendar();
    setView("timeGridWeek", "14 – 20 de dez. de 2026");
    await flushPromises();

    expect(calendar.find('[data-test="calendar-title"]').text()).toBe(
      "14 – 20 de dez. de 2026"
    );
    expect(
      calendar.find('[data-view="semana"]').attributes("aria-pressed")
    ).toBe("true");

    await calendar.find('[data-test="calendar-today"]').trigger("click");
    await calendar.find('[data-test="calendar-prev"]').trigger("click");
    await calendar.find('[data-test="calendar-next"]').trigger("click");
    expect(mocks.controller!.today).toHaveBeenCalled();
    expect(mocks.controller!.prev).toHaveBeenCalled();
    expect(mocks.controller!.next).toHaveBeenCalled();

    await calendar.find('[data-view="mes"]').trigger("click");
    expect(mocks.controller!.changeView).toHaveBeenCalledWith("dayGridMonth");
  });

  it("tela larga: mês em miniatura ao lado, com a semana marcada", async () => {
    const calendar = await mountCalendar();
    setView("timeGridWeek", "14 – 20 de dez. de 2026");
    mocks.controller!.view!.currentStart = new Date(2026, 11, 14);
    mocks.controller!.view!.currentEnd = new Date(2026, 11, 21);
    await flushPromises();

    const mini = calendar.findComponent({ name: "MiniMonth" });
    expect(calendar.find(".mk-agenda-cal__aside").exists()).toBe(true);
    expect(mini.props("selected")).toEqual(new Date(2026, 11, 16));
    expect(mini.props("range")).toEqual({
      start: new Date(2026, 11, 14),
      end: new Date(2026, 11, 21)
    });

    const day = new Date(2026, 11, 8);
    mini.vm.$emit("select", day);
    expect(mocks.controller!.gotoDate).toHaveBeenCalledWith(day);
  });

  it("no mês o mini calendário não marca faixa", async () => {
    const calendar = await mountCalendar();
    setView("dayGridMonth", "dezembro de 2026");
    await flushPromises();

    expect(
      calendar.findComponent({ name: "MiniMonth" }).props("range")
    ).toBeNull();
    expect(calendar.find('[data-test="calendar-title"]').text()).toBe(
      "Dezembro de 2026"
    );
  });

  it("tela estreita: sem painel, o título abre o mês em miniatura", async () => {
    mocks.width = 1100;
    const calendar = await mountCalendar();

    expect(calendar.find(".mk-agenda-cal__aside").exists()).toBe(false);
    const menu = calendar.find(".q-menu-stub");
    expect(menu.find('[data-test="mini-month"]').exists()).toBe(true);
  });

  it("horários livres só entram nas visões por hora", async () => {
    await mountCalendar();
    const ids = () => option<{ id: string }[]>("events").map(event => event.id);

    setView("dayGridMonth");
    await flushPromises();
    expect(ids()).toEqual(["a1"]);

    setView("timeGridDay");
    await flushPromises();
    expect(ids()).toEqual(["a1", "slot-s1"]);
  });

  it("clicar num agendamento emite edit", async () => {
    const calendar = await mountCalendar();

    option<Callback>("eventClick")({
      event: { extendedProps: { kind: "appointment", appointment } }
    });
    expect(calendar.emitted("edit")).toEqual([[appointment]]);
  });

  it("clique na grade por hora: horário livre ou horário vazio", async () => {
    const calendar = await mountCalendar();
    const view = { type: "timeGridWeek" };

    option<Callback>("dateClick")({
      date: new Date(2026, 11, 18, 11, 15),
      view
    });
    expect(calendar.emitted("createFromSlot")).toEqual([[freeSlot]]);

    const empty = new Date(2026, 11, 18, 14);
    option<Callback>("dateClick")({ date: empty, view });
    expect(calendar.emitted("create")).toEqual([[empty]]);
  });

  it("sem permissão de escrita o clique na grade não cria nada", async () => {
    const calendar = await mountCalendar({ canWrite: false });

    option<Callback>("dateClick")({
      date: new Date(2026, 11, 18, 11, 15),
      view: { type: "timeGridDay" }
    });
    expect(calendar.emitted("createFromSlot")).toBeUndefined();
    expect(calendar.emitted("create")).toBeUndefined();
  });

  it("no mês o clique no dia abre a visão Dia", async () => {
    const calendar = await mountCalendar();
    const day = new Date(2026, 11, 18);

    option<Callback>("dateClick")({
      date: day,
      view: { type: "dayGridMonth" }
    });
    expect(mocks.controller!.gotoDate).toHaveBeenCalledWith(day);
    expect(mocks.controller!.changeView).toHaveBeenCalledWith("timeGridDay");
    expect(calendar.emitted("create")).toBeUndefined();
  });

  it("datesSet emite o período (fim inclusivo) e a visão", async () => {
    const calendar = await mountCalendar();

    option<Callback>("datesSet")({
      start: new Date(2026, 11, 14),
      end: new Date(2026, 11, 21),
      view: { type: "timeGridWeek" }
    });

    expect(calendar.emitted("rangeChange")).toEqual([
      [
        {
          from: new Date(2026, 11, 14),
          to: new Date(2026, 11, 20, 23, 59, 59, 999)
        }
      ]
    ]);
    expect(calendar.emitted("viewChange")).toEqual([["semana"]]);
  });
});
