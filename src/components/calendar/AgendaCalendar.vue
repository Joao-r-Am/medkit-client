<template>
  <div
    class="mk-agenda-cal"
    :class="{
      'mk-agenda-cal--compact': compact,
      'mk-agenda-cal--wide': wide
    }"
  >
    <!-- Cabeçalho na largura toda, logo abaixo da busca da página -->
    <div class="mk-agenda-cal__head">
      <h2 v-if="wide" class="mk-agenda-cal__title" data-test="calendar-title">
        {{ title }}
      </h2>
      <!-- Sem espaço para o painel: o título abre o mês em miniatura -->
      <q-btn
        v-else
        flat
        no-caps
        class="mk-agenda-cal__title mk-agenda-cal__title-btn"
        icon-right="sym_o_arrow_drop_down"
        :label="title"
        :aria-label="`${title}. Escolher outro dia`"
        data-test="calendar-title"
      >
        <q-menu
          v-model="miniOpen"
          anchor="bottom left"
          self="top left"
          :offset="[0, 6]"
          class="mk-agenda-cal__mini-menu"
        >
          <MiniMonth
            :selected="focusDate"
            :range="miniRange"
            :touch="compact"
            @select="goToDate"
          />
        </q-menu>
      </q-btn>

      <div class="mk-agenda-cal__nav">
        <q-btn
          class="mk-btn-secondary"
          label="Hoje"
          data-test="calendar-today"
          @click="controller.today()"
        />
        <q-btn
          flat
          round
          class="mk-icon-btn mk-icon-btn--lg"
          icon="sym_o_chevron_left"
          :aria-label="`${stepLabels[currentView]} anterior`"
          data-test="calendar-prev"
          @click="controller.prev()"
        />
        <q-btn
          flat
          round
          class="mk-icon-btn mk-icon-btn--lg"
          icon="sym_o_chevron_right"
          :aria-label="`Próximo ${stepLabels[currentView].toLowerCase()}`"
          data-test="calendar-next"
          @click="controller.next()"
        />
      </div>

      <q-btn-toggle
        :model-value="currentView"
        :options="viewOptions"
        no-caps
        unelevated
        class="mk-segment mk-agenda-cal__views"
        color="transparent"
        text-color="grey-9"
        toggle-color="white"
        toggle-text-color="dark"
        aria-label="Visão do calendário"
        data-test="calendar-view"
        @update:model-value="changeView"
      />
    </div>

    <!-- Tela larga: mês em miniatura ao lado da grade, como no Google Agenda -->
    <div class="mk-agenda-cal__content">
      <aside
        v-if="wide"
        class="mk-agenda-cal__aside mk-surface"
        aria-label="Navegar pelos dias"
      >
        <MiniMonth
          :selected="focusDate"
          :range="miniRange"
          @select="goToDate"
        />
      </aside>

      <div class="mk-agenda-cal__body mk-surface">
        <FullCalendar :options="options">
          <template #eventContent="arg">
            <div
              v-if="isTimeGrid(arg.view.type)"
              class="mk-cal-event"
              :title="tooltipOf(arg.event)"
            >
              <span class="mk-cal-event__time">{{ arg.timeText }}</span>
              <span class="mk-cal-event__title">{{ arg.event.title }}</span>
              <span v-if="!arg.isShort" class="mk-cal-event__service">
                {{ serviceOf(arg.event) }}
              </span>
            </div>
            <div
              v-else-if="arg.view.type.startsWith('list')"
              class="mk-cal-event mk-cal-event--list"
              :title="tooltipOf(arg.event)"
            >
              <span class="mk-cal-event__title">{{ arg.event.title }}</span>
              <span class="mk-cal-event__service">
                {{ detailOf(arg.event) }}
              </span>
            </div>
            <!-- Celular: no mês só o ponto na cor do profissional -->
            <span
              v-else-if="compact"
              class="mk-cal-event__dot"
              :style="{ background: arg.color }"
              :title="tooltipOf(arg.event)"
            />
            <div
              v-else
              class="mk-cal-event mk-cal-event--inline"
              :title="tooltipOf(arg.event)"
            >
              <span class="mk-cal-event__time">{{ arg.timeText }}</span>
              <span class="mk-cal-event__title">{{ arg.event.title }}</span>
            </div>
          </template>
        </FullCalendar>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
/** Visões do calendário, com o nome que vai para a URL (`&cal=`). */
export type CalendarViewKey = "mes" | "semana" | "dia" | "lista";

export function parseCalendarView(value: unknown): CalendarViewKey | null {
  return value === "mes" ||
    value === "semana" ||
    value === "dia" ||
    value === "lista"
    ? value
    : null;
}
</script>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import FullCalendar, {
  useCalendarController,
  type CalendarOptions,
  type DateClickInfo,
  type DatesSetInfo,
  type EventApi,
  type EventClickInfo
} from "@fullcalendar/vue3";
import dayGridPlugin from "@fullcalendar/vue3/daygrid";
import interactionPlugin from "@fullcalendar/vue3/interaction";
import listPlugin from "@fullcalendar/vue3/list";
import ptBrLocale from "@fullcalendar/vue3/locales/pt-br";
import breezyTheme from "@fullcalendar/vue3/themes/breezy";
import timeGridPlugin from "@fullcalendar/vue3/timegrid";
import "@fullcalendar/vue3/skeleton.css";
import "@fullcalendar/vue3/themes/breezy/theme.css";
import "@/css/calendar.scss";
import type {
  CalendarAppointment,
  CalendarSlot
} from "@/components/calendar/calendar.types";
import MiniMonth from "@/components/calendar/MiniMonth.vue";
import { useCompact } from "@/composables/useCompact";
import { serviceLabel } from "@/utils/appointment-utils";
import {
  appointmentTooltip,
  buildCalendarEvents,
  freeSlotAt,
  isFreeSlot,
  visibleHourRange,
  type CalendarEventProps
} from "@/utils/calendar-events";

defineOptions({ name: "AgendaCalendar" });

/*
 * No celular a "semana" mostra 3 dias (como Google e Apple): sete colunas de
 * 40px não deixam ler nada. A URL continua com `cal=semana`.
 */
const DESKTOP_VIEWS: Record<CalendarViewKey, string> = {
  mes: "dayGridMonth",
  semana: "timeGridWeek",
  dia: "timeGridDay",
  lista: "listWeek"
};
const COMPACT_VIEWS: Record<CalendarViewKey, string> = {
  ...DESKTOP_VIEWS,
  semana: "timeGridThreeDay"
};

const props = withDefaults(
  defineProps<{
    appointments: CalendarAppointment[];
    /** Horários da agenda: os livres aparecem como faixa nas visões por hora. */
    slots?: CalendarSlot[];
    /** Clicar num horário vazio cria agendamento só com `appointments.write`. */
    canWrite?: boolean;
    /** Visão inicial (da URL); sem ela, Semana no desktop e Lista no celular. */
    initialView?: CalendarViewKey | null;
  }>(),
  { slots: () => [], canWrite: true, initialView: null }
);

const emit = defineEmits<{
  edit: [appointment: CalendarAppointment];
  /** Horário vazio (fora de um horário livre) clicado. */
  create: [date: Date];
  createFromSlot: [slot: CalendarSlot];
  /** Período visível, com o fim inclusivo (último instante do último dia). */
  rangeChange: [range: { from: Date; to: Date }];
  viewChange: [view: CalendarViewKey];
}>();

/** Abaixo disto o painel lateral apertaria a semana: vira menu no título. */
const WIDE_BREAKPOINT = 1200;

const $q = useQuasar();
const compact = useCompact();
const wide = computed(() => $q.screen.width >= WIDE_BREAKPOINT);
const controller = useCalendarController();

const viewTypes = computed(() =>
  compact.value ? COMPACT_VIEWS : DESKTOP_VIEWS
);

const viewOptions = computed<{ label: string; value: CalendarViewKey }[]>(
  () => [
    { label: "Mês", value: "mes" },
    { label: compact.value ? "3 dias" : "Semana", value: "semana" },
    { label: "Dia", value: "dia" },
    { label: "Lista", value: "lista" }
  ]
);

/** Nome do passo dos botões ‹ › em cada visão (para o aria-label). */
const stepLabels = computed<Record<CalendarViewKey, string>>(() => ({
  mes: "Mês",
  semana: compact.value ? "Período" : "Semana",
  dia: "Dia",
  lista: "Semana"
}));

const startView: CalendarViewKey =
  props.initialView ?? (compact.value ? "lista" : "semana");

function keyOfType(type: string | undefined): CalendarViewKey {
  if (type === "timeGridThreeDay") return "semana";
  const entry = Object.entries(DESKTOP_VIEWS).find(
    ([, value]) => value === type
  );
  return (entry?.[0] as CalendarViewKey | undefined) ?? startView;
}

const currentView = computed(() => keyOfType(controller.view?.type));
const title = computed(() => {
  const text = controller.view?.title ?? "";
  return text.charAt(0).toUpperCase() + text.slice(1);
});

function changeView(view: CalendarViewKey) {
  controller.changeView(viewTypes.value[view]);
}

// Girar a tela/redimensionar troca semana ⇄ 3 dias mantendo a visão escolhida.
watch(compact, () => {
  if (controller.view) changeView(currentView.value);
});

// ------------------------------------------------------------------
// Mês em miniatura
// ------------------------------------------------------------------

const miniOpen = ref(false);

const focusDate = computed(() => controller.getDate() ?? new Date());

/** Semana (ou 3 dias, ou dia) visível em faixa; no mês não marca nada. */
const miniRange = computed(() => {
  const view = controller.view;
  if (!view || view.type === "dayGridMonth") return null;
  return { start: view.currentStart, end: view.currentEnd };
});

function goToDate(date: Date) {
  controller.gotoDate(date);
  miniOpen.value = false;
}

function isTimeGrid(type: string): boolean {
  return type.startsWith("timeGrid");
}

// ------------------------------------------------------------------
// Eventos
// ------------------------------------------------------------------

function propsOf(event: EventApi): CalendarEventProps | undefined {
  return event.extendedProps as CalendarEventProps | undefined;
}

function appointmentOf(event: EventApi): CalendarAppointment | undefined {
  const data = propsOf(event);
  return data?.kind === "appointment" ? data.appointment : undefined;
}

function serviceOf(event: EventApi): string {
  const appointment = appointmentOf(event);
  return appointment ? serviceLabel(appointment) : "";
}

function detailOf(event: EventApi): string {
  const appointment = appointmentOf(event);
  if (!appointment) return "";
  return [serviceLabel(appointment), appointment.professional?.name]
    .filter(Boolean)
    .join(" · ");
}

function tooltipOf(event: EventApi): string {
  const appointment = appointmentOf(event);
  return appointment ? appointmentTooltip(appointment) : event.title;
}

const freeSlots = computed(() => props.slots.filter(isFreeSlot));

// Horários livres só nas visões por hora: no mês e na lista virariam ruído.
const events = computed(() =>
  buildCalendarEvents(
    props.appointments,
    isTimeGrid(controller.view?.type ?? "") ? freeSlots.value : []
  )
);

const hourRange = computed(() =>
  visibleHourRange([...props.appointments, ...freeSlots.value])
);

// Abre a grade perto da hora atual (uma hora antes), dentro da faixa visível.
function initialScrollTime(): string {
  const firstHour = Number(hourRange.value.slotMinTime.slice(0, 2));
  const hour = Math.max(firstHour, new Date().getHours() - 1);
  return `${String(hour).padStart(2, "0")}:00:00`;
}

// ------------------------------------------------------------------
// Interações
// ------------------------------------------------------------------

function onEventClick(info: EventClickInfo) {
  const appointment = appointmentOf(info.event);
  if (appointment) emit("edit", appointment);
}

function onDateClick(info: DateClickInfo) {
  // No mês o clique leva ao dia; nas visões por hora, cria no horário.
  if (!isTimeGrid(info.view.type)) {
    controller.gotoDate(info.date);
    controller.changeView(viewTypes.value.dia);
    return;
  }
  if (!props.canWrite) return;
  const slot = freeSlotAt(freeSlots.value, info.date);
  if (slot) emit("createFromSlot", slot);
  else emit("create", info.date);
}

function onDatesSet(info: DatesSetInfo) {
  emit("rangeChange", {
    from: info.start,
    to: new Date(info.end.getTime() - 1)
  });
  emit("viewChange", keyOfType(info.view.type));
}

const WEEK_TITLE = {
  day: "numeric",
  month: "short",
  year: "numeric"
} as const;

const timeFormat = {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
} as const;

const options = computed<CalendarOptions>(() => ({
  plugins: [
    breezyTheme,
    dayGridPlugin,
    timeGridPlugin,
    listPlugin,
    interactionPlugin
  ],
  controller,
  locale: ptBrLocale,
  scopeClass: "mk-cal-scope",
  headerToolbar: false,
  initialView: viewTypes.value[startView],
  firstDay: 1,
  height: "100%",
  editable: false,
  selectable: false,
  nowIndicator: true,
  navLinks: true,
  navLinkDayClick: DESKTOP_VIEWS.dia,
  moreLinkText: (count: number) => `+${count} mais`,
  allDaySlot: false,
  slotDuration: "00:30:00",
  slotMinTime: hourRange.value.slotMinTime,
  slotMaxTime: hourRange.value.slotMaxTime,
  scrollTime: initialScrollTime(),
  slotEventOverlap: false,
  eventTimeFormat: timeFormat,
  slotHeaderFormat: timeFormat,
  views: {
    // Celular: no mês só pontos e horário; o dia completo fica na visão Dia.
    // Até 3 por dia (2 no celular) e "+N mais"; a grade rola se não couber.
    dayGridMonth: {
      eventDisplay: compact.value ? "list-item" : "auto",
      dayMaxEvents: 3,
      fixedWeekCount: false
    },
    // Semana e lista: "14 – 20 de dez. de 2026" (o padrão mostra só o mês).
    timeGridWeek: { titleFormat: WEEK_TITLE },
    timeGridThreeDay: {
      type: "timeGrid",
      duration: { days: 3 },
      titleFormat: WEEK_TITLE
    },
    listWeek: {
      titleFormat: WEEK_TITLE,
      // Celular: "seg." / "14 de dez." no lugar da data por extenso.
      ...(compact.value
        ? {
            listDayFormat: { weekday: "short" },
            listDayAltFormat: { day: "numeric", month: "short" }
          }
        : {})
    },
    timeGridDay: {
      titleFormat: { weekday: "long", day: "numeric", month: "long" }
    }
  },
  events: events.value,
  eventClick: onEventClick,
  dateClick: onDateClick,
  datesSet: onDatesSet
}));
</script>

<style scoped lang="scss">
.mk-agenda-cal {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}

// Mês em miniatura e grade começam na mesma linha.
.mk-agenda-cal__content {
  display: flex;
  flex: 1;
  gap: 18px;
  min-height: 0;
}

.mk-agenda-cal__aside {
  flex: none;
  align-self: flex-start;
  padding: 14px;
  border-radius: var(--mk-radius-md);
}

.mk-agenda-cal__title-btn {
  min-height: 44px;
  padding: 0 6px 0 8px;
  margin-left: -8px;
  border-radius: var(--mk-radius-sm);
}

:global(.mk-agenda-cal__mini-menu) {
  padding: 12px;
  border-radius: var(--mk-radius-md);
}

.mk-agenda-cal__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}

.mk-agenda-cal__title {
  margin: 0;
  text-transform: none;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--mk-ink);
}

.mk-agenda-cal__nav {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mk-agenda-cal__views {
  margin-left: auto;
}

.mk-agenda-cal__body {
  flex: 1;
  min-width: 0;
  min-height: 420px;
  overflow: hidden;
  border-radius: var(--mk-radius-md);
}

// Celular: título numa linha; navegação e visões dividem a de baixo.
.mk-agenda-cal--compact {
  .mk-agenda-cal__title {
    flex: 1 1 100%;
    font-size: 18px;
  }

  .mk-agenda-cal__views {
    flex: 1 1 auto;
    margin-left: 0;

    :deep(.q-btn) {
      flex: 1 1 0;
      padding: 0 8px;
    }
  }

  // A página rola no celular: o calendário ganha altura própria.
  .mk-agenda-cal__content {
    flex: none;
  }

  .mk-agenda-cal__body {
    height: 72vh;
    min-height: 420px;
  }
}
</style>
