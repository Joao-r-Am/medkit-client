<template>
  <div class="weekly-agenda">
    <div class="weekly-agenda__header">
      <div class="weekly-agenda__heading">
        <h2 class="weekly-agenda__title mk-num">
          {{ isSingleDay ? dayLabel : weekLabel }}
        </h2>
        <p class="weekly-agenda__count" data-test="week-count">
          {{ countLabel }}
        </p>
      </div>
      <div class="weekly-agenda__nav">
        <q-btn
          class="mk-btn-secondary"
          label="Hoje"
          data-test="week-today"
          @click="goToday"
        />
        <!-- No modo dia os ‹ › movem o DIA; no desktop, a semana inteira -->
        <q-btn
          flat
          round
          class="mk-icon-btn"
          icon="sym_o_chevron_left"
          :aria-label="isSingleDay ? 'Dia anterior' : 'Semana anterior'"
          data-test="week-prev"
          @click="previous"
        />
        <q-btn
          flat
          round
          class="mk-icon-btn"
          icon="sym_o_chevron_right"
          :aria-label="isSingleDay ? 'Próximo dia' : 'Próxima semana'"
          data-test="week-next"
          @click="next"
        />
      </div>
    </div>

    <div ref="scrollRef" class="weekly-agenda__scroll">
      <div
        class="weekly-agenda__grid"
        :class="{ 'weekly-agenda__grid--single': isSingleDay }"
      >
        <div class="weekly-agenda__corner" />

        <div
          v-for="day in visibleDays"
          :key="`header-${toDateKey(day.date)}`"
          class="weekly-agenda__day-header"
          :class="{
            'weekly-agenda__day-header--today': day.isToday
          }"
        >
          <span class="weekly-agenda__day-name">{{ day.name }}</span>
          <span
            class="weekly-agenda__day-number"
            :class="{ 'weekly-agenda__day-number--today': day.isToday }"
          >
            {{ day.number }}
          </span>
        </div>

        <div class="weekly-agenda__time-column" :style="columnStyle">
          <div
            v-for="hour in hours"
            :key="hour"
            class="weekly-agenda__time-label"
            :style="{ top: hourToPixel(hour - startHour) + 'px' }"
          >
            {{ String(hour).padStart(2, "0") }}:00
          </div>
        </div>

        <div
          v-for="day in visibleDays"
          :key="`col-${toDateKey(day.date)}`"
          class="weekly-agenda__day-column"
          :class="{
            'weekly-agenda__day-column--today': day.isToday,
            'weekly-agenda__day-column--readonly': !canWrite
          }"
          :style="columnStyle"
          @click="onGridClick($event, day)"
        >
          <div
            v-for="hour in hours"
            :key="`line-${hour}`"
            class="weekly-agenda__hour-line"
            :style="{ top: hourToPixel(hour - startHour) + 'px' }"
          />
          <div
            v-for="hour in hours"
            :key="`half-${hour}`"
            class="weekly-agenda__half-hour-line"
            :style="{
              top: hourToPixel(hour - startHour) + hourHeight / 2 + 'px'
            }"
          />

          <div
            v-for="appt in dayAppointments(day.date)"
            :key="appt.id"
            class="weekly-agenda__event"
            :class="{
              'weekly-agenda__event--cancelled': isCancelled(appt)
            }"
            :style="eventStyle(appt)"
            @click.stop="onEventClick(appt)"
          >
            <span class="weekly-agenda__event-time">
              {{ formatTime(appt.startTime) }} – {{ formatTime(appt.endTime) }}
            </span>
            <span class="weekly-agenda__event-label">
              {{ appt.patient?.name ?? serviceLabel(appt) }}
            </span>
            <span class="weekly-agenda__event-service">
              {{ serviceLabel(appt) }}
            </span>
            <q-tooltip
              anchor="top middle"
              self="bottom middle"
              :offset="[0, 8]"
              class="weekly-agenda__tooltip"
            >
              <div class="weekly-agenda__tooltip-title">
                {{ appt.patient?.name ?? "-" }}
              </div>
              <div>{{ serviceLabel(appt) }}</div>
              <div v-if="appt.professional?.name">
                {{ appt.professional.name }}
              </div>
              <div>{{ statusLabel(appt.status ?? "") }}</div>
            </q-tooltip>
          </div>

          <div
            v-if="showNowLine(day.isToday)"
            class="weekly-agenda__now-line"
            :style="{ top: nowLineTop + 'px' }"
          >
            <div class="weekly-agenda__now-dot" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  ref,
  watch,
  onMounted,
  onBeforeUnmount
} from "vue";
import { useCompact } from "@/composables/useCompact";
import {
  professionalColor,
  readableTextColor,
  serviceLabel,
  statusLabel
} from "@/utils/appointment-utils";
import { formatTime, getWeekRange } from "@/utils/date";
import type { WeekRange } from "@/utils/date";
import { plural } from "@/utils/format";

defineOptions({ name: "WeeklyAgenda" });

interface WeeklyAppointment {
  id: string;
  startTime?: string | Date;
  endTime?: string | Date;
  status?: string;
  patient?: { name?: string } | null;
  professional?: { id?: string; name?: string } | null;
  exam?: { name?: string } | null;
  procedure?: { name?: string } | null;
}

interface WeekDay {
  date: Date;
  name: string;
  number: number;
  isToday: boolean;
}

const props = withDefaults(
  defineProps<{
    appointments: WeeklyAppointment[];
    /** Clicar na grade cria agendamento só com `appointments.write`. */
    canWrite?: boolean;
  }>(),
  { canWrite: true }
);

const emit = defineEmits<{
  edit: [appointment: WeeklyAppointment];
  remove: [appointment: WeeklyAppointment];
  create: [data: { date: Date; hour?: number; minute?: number }];
  weekChange: [range: WeekRange];
}>();

const hourHeight = 64;
const snapMinutes = 30;

// Expediente do design (08–21), ampliado se houver atendimento fora dele —
// nada da semana fica escondido fora da grade.
const DEFAULT_START = 8;
const DEFAULT_END = 21;

const startHour = computed(() => {
  let first = DEFAULT_START;
  for (const appt of props.appointments) {
    if (appt.startTime)
      first = Math.min(first, new Date(appt.startTime).getHours());
  }
  return first;
});

const endHour = computed(() => {
  let last = DEFAULT_END;
  for (const appt of props.appointments) {
    if (!appt.endTime) continue;
    const end = new Date(appt.endTime);
    const hour = end.getMinutes() > 0 ? end.getHours() : end.getHours() - 1;
    last = Math.max(last, Math.min(hour, 23));
  }
  return last;
});

const hours = computed(() =>
  Array.from(
    { length: endHour.value - startHour.value + 1 },
    (_, i) => startHour.value + i
  )
);

const totalHeight = computed(
  () => (endHour.value - startHour.value + 1) * hourHeight
);
const columnStyle = computed(() => ({ height: `${totalHeight.value}px` }));

const dayNames = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const weekStart = ref(getWeekRange().from);

const weekDays = computed<WeekDay[]>(() => {
  const days: WeekDay[] = [];
  const today = new Date();
  const todayKey = toDateKey(today);

  for (let i = 0; i < 7; i++) {
    const date = new Date(weekStart.value);
    date.setDate(date.getDate() + i);
    const dateKey = toDateKey(date);

    days.push({
      date,
      name: dayNames[i]!,
      number: date.getDate(),
      isToday: dateKey === todayKey
    });
  }

  return days;
});

// Modo dia único: abaixo de 900px a grade de 7 dias não cabe sem scroll
// horizontal — renderizamos 1 dia só.
const isSingleDay = useCompact();

// Índice (0–6) do dia visível quando está no modo dia único.
const mobileDayIndex = ref(0);

// Índice do dia de hoje dentro da semana exibida (0 se a semana não o contém).
function todayIndexInWeek(): number {
  const key = toDateKey(new Date());
  return Math.max(
    0,
    weekDays.value.findIndex(d => toDateKey(d.date) === key)
  );
}

// No modo dia renderiza só a célula escolhida; no desktop, os 7 dias.
const visibleDays = computed(() => {
  if (!isSingleDay.value) return weekDays.value;
  return [weekDays.value[mobileDayIndex.value] ?? weekDays.value[0]!];
});

// Título do modo dia: "seg, 29 set".
const dayLabel = computed(() => {
  const day = weekDays.value[mobileDayIndex.value];
  if (!day) return "";
  const date = day.date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short"
  });
  return `${day.name}, ${date.replace(".", "")}`;
});

// Elemento de scroll da grade (para posicionar a vista na hora atual).
const scrollRef = ref<HTMLElement | null>(null);

const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long" });

/** "14 – 20 de dezembro" (ou "28 de dezembro – 3 de janeiro"). */
const weekLabel = computed(() => {
  const start = weekDays.value[0]!.date;
  const end = weekDays.value[6]!.date;
  const endText = `${end.getDate()} de ${monthName.format(end)}`;
  return start.getMonth() === end.getMonth()
    ? `${start.getDate()} – ${endText}`
    : `${start.getDate()} de ${monthName.format(start)} – ${endText}`;
});

/** Atendimentos da semana visível, sem os cancelados. */
const countLabel = computed(() => {
  const count = props.appointments.filter(appt => !isCancelled(appt)).length;
  return `${plural(count, "atendimento", "atendimentos")} na semana`;
});

const now = ref(new Date());

const nowLineTop = computed(() => {
  const hour = now.value.getHours();
  const minute = now.value.getMinutes();
  if (hour < startHour.value || hour > endHour.value) return -10;
  return hourToPixel(hour - startHour.value) + (minute / 60) * hourHeight;
});

watch(
  weekStart,
  start => {
    emit("weekChange", getWeekRange(start));
  },
  { immediate: true }
);

const appointmentsByDay = computed(() => {
  const map = new Map<string, WeeklyAppointment[]>();
  for (const appt of props.appointments) {
    if (!appt.startTime) continue;
    const key = toDateKey(appt.startTime);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(appt);
  }
  return map;
});

function dayAppointments(date: Date) {
  const key = toDateKey(date);
  return (appointmentsByDay.value.get(key) ?? [])
    .filter(appt => appt.startTime && appt.endTime)
    .sort((a, b) => {
      return (
        new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime()
      );
    });
}

function toDateKey(value: string | Date): string {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function hourToPixel(hourOffset: number) {
  return hourOffset * hourHeight;
}

function isCancelled(appt: WeeklyAppointment) {
  return String(appt.status ?? "").toUpperCase() === "CANCELLED";
}

function eventStyle(appt: WeeklyAppointment) {
  if (!appt.startTime || !appt.endTime) return { display: "none" };

  const start = new Date(appt.startTime);
  const end = new Date(appt.endTime);
  const startHourVal = start.getHours() + start.getMinutes() / 60;
  const endHourVal = end.getHours() + end.getMinutes() / 60;

  const visibleStart = Math.max(startHourVal, startHour.value);
  const visibleEnd = Math.min(endHourVal, endHour.value + 1);
  if (visibleEnd <= visibleStart) return { display: "none" };

  const top = (visibleStart - startHour.value) * hourHeight + 1;
  const height = Math.max((visibleEnd - visibleStart) * hourHeight - 2, 28);

  const color = professionalColor(appt.professional?.id);
  const text = readableTextColor(color);

  return {
    top: top + "px",
    height: height + "px",
    background: color,
    color: text,
    borderLeft: `3px solid ${darkenColor(color)}`
  };
}

function darkenColor(hex: string) {
  if (!hex.startsWith("#") || hex.length < 7) return hex;
  let r = parseInt(hex.slice(1, 3), 16);
  let g = parseInt(hex.slice(3, 5), 16);
  let b = parseInt(hex.slice(5, 7), 16);
  r = Math.max(0, r - 30);
  g = Math.max(0, g - 30);
  b = Math.max(0, b - 30);
  return `#${[r, g, b].map(c => c.toString(16).padStart(2, "0")).join("")}`;
}

function showNowLine(isToday: boolean) {
  if (!isToday) return false;
  const hour = now.value.getHours();
  return hour >= startHour.value && hour <= endHour.value;
}

function onGridClick(event: MouseEvent, day: WeekDay) {
  if (!props.canWrite) return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const y = Math.min(
    Math.max(event.clientY - rect.top, 0),
    totalHeight.value - 1
  );
  const totalMinutes =
    Math.floor(((y / hourHeight) * 60) / snapMinutes) * snapMinutes;
  const hour = startHour.value + Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const clampedHour = Math.max(startHour.value, Math.min(endHour.value, hour));

  emit("create", { date: day.date, hour: clampedHour, minute });
}

function onEventClick(appt: WeeklyAppointment) {
  emit("edit", appt);
}

// Navegação: no modo dia ‹ › andam um dia (pulando de semana nas bordas);
// no desktop andam uma semana inteira.
function previous() {
  if (isSingleDay.value) {
    moveDay(-1);
    return;
  }
  shiftWeek(-7);
}

function next() {
  if (isSingleDay.value) {
    moveDay(1);
    return;
  }
  shiftWeek(7);
}

function moveDay(delta: number) {
  const target = mobileDayIndex.value + delta;
  if (target < 0) {
    shiftWeek(-7);
    mobileDayIndex.value = 6;
    return;
  }
  if (target > 6) {
    shiftWeek(7);
    mobileDayIndex.value = 0;
    return;
  }
  mobileDayIndex.value = target;
}

function shiftWeek(days: number) {
  const newStart = new Date(weekStart.value);
  newStart.setDate(newStart.getDate() + days);
  weekStart.value = newStart;
}

function goToday() {
  weekStart.value = getWeekRange().from;
  mobileDayIndex.value = todayIndexInWeek();
  if (isSingleDay.value) void nextTick(scrollToNow);
}

// Rola a grade até perto da linha do "agora" (08h fora do expediente): a grade
// tem 1088px e abrir no topo mostraria só a madrugada vazia.
function scrollToNow() {
  const el = scrollRef.value;
  if (!el) return;
  const anchor =
    nowLineTop.value > 0
      ? nowLineTop.value
      : hourToPixel(DEFAULT_START - startHour.value);
  el.scrollTop = Math.max(0, anchor - el.clientHeight / 3);
}

// Ao entrar no modo dia (resize/mobile), volta para o dia de hoje e posiciona
// a vista na hora atual.
watch(isSingleDay, single => {
  if (!single) return;
  mobileDayIndex.value = todayIndexInWeek();
  void nextTick(scrollToNow);
});

let nowInterval: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  // No modo dia único, abre já rolado até a hora atual.
  if (isSingleDay.value) void nextTick(scrollToNow);

  nowInterval = setInterval(() => {
    now.value = new Date();
  }, 60000);
});

onBeforeUnmount(() => {
  if (nowInterval) clearInterval(nowInterval);
});
</script>

<style scoped lang="scss">
.weekly-agenda {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  // Altura mínima em telas desktop baixas: a grade de horas continua com
  // scroll interno e o painel da aba rola até o fim quando a janela é menor.
  min-height: 520px;
  background: #fff;
  border-radius: 18px;
  border: 1px solid #ede3d2;
  padding: 18px;

  // Celular: menos moldura e menos espaço entre as partes = mais altura
  // útil para a grade de horas (o card branco ocupa a tela inteira).
  @media (max-width: 899.98px) {
    gap: 8px;
    padding: 10px;
  }
}

.weekly-agenda__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.weekly-agenda__nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.weekly-agenda__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--mk-ink);
}

.weekly-agenda__count {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.weekly-agenda__scroll {
  flex: 1;
  min-height: 0;
  overflow-x: auto;
  overflow-y: auto;
  border: 1px solid var(--mk-line);
  border-radius: 8px;
}

.weekly-agenda__grid {
  display: grid;
  grid-template-columns: 64px repeat(7, minmax(132px, 1fr));
  min-width: 1024px;
  position: relative;
}

// Modo dia único (<1024px): coluna de tempo estreita + o dia em largura total,
// sem min-width — acaba o scroll horizontal e o evento fica bem legível.
// (Regra própria porque grid-template-columns não tem utilitário no Quasar.)
.weekly-agenda__grid--single {
  grid-template-columns: 56px minmax(0, 1fr);
  min-width: 0;
}

.weekly-agenda__corner {
  position: sticky;
  top: 0;
  z-index: 6;
  background: #fff;
  border-bottom: 1px solid var(--mk-line);
}

.weekly-agenda__day-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 0;
  position: sticky;
  top: 0;
  background: #fff;
  z-index: 5;
  border-bottom: 1px solid var(--mk-line);
  border-left: 1px solid var(--mk-line);

  &--today {
    background: var(--mk-sage-soft);
  }
}

.weekly-agenda__day-name {
  font-size: 11px;
  font-weight: 700;
  color: var(--mk-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.weekly-agenda__day-number {
  font-size: 18px;
  font-weight: 700;
  color: var(--mk-ink);
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;

  &--today {
    background: var(--mk-sage);
    color: #fff;
  }
}

.weekly-agenda__time-column {
  position: relative;
}

.weekly-agenda__time-label {
  position: absolute;
  right: 8px;
  font-size: 11px;
  color: var(--mk-muted);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  transform: translateY(-50%);
}

.weekly-agenda__day-column {
  position: relative;
  border-left: 1px solid var(--mk-line);
  cursor: cell;
  transition: background-color 0.15s;

  &:hover {
    background: var(--mk-ivory);
  }

  &--today {
    background: rgba(59, 98, 70, 0.04);

    &:hover {
      background: rgba(59, 98, 70, 0.08);
    }
  }

  &--readonly {
    cursor: default;
  }
}

.weekly-agenda__hour-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px solid var(--mk-line);
  pointer-events: none;
}

.weekly-agenda__half-hour-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px dashed #f0ebe3;
  pointer-events: none;
}

.weekly-agenda__event {
  position: absolute;
  left: 4px;
  right: 4px;
  padding: 0px 0px 4px 4px;
  border-radius: 8px;
  font-size: 0.75rem;
  cursor: pointer;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  transition:
    filter 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
  z-index: 2;

  &:hover {
    filter: brightness(0.94);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
    transform: translateY(-1px);
    z-index: 4;
  }

  &--cancelled {
    opacity: 0.6;
    text-decoration: line-through;
  }
}

.weekly-agenda__event-time {
  font-weight: 700;
  display: block;
  font-size: 0.623rem;
}

.weekly-agenda__event-service {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  opacity: 0.85;
}

.weekly-agenda__event-label {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  font-weight: 600;
}

.weekly-agenda__tooltip {
  font-size: 0.75rem;
  line-height: 1.5;
}

.weekly-agenda__tooltip-title {
  font-weight: 700;
}

.weekly-agenda__now-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--mk-tile);
  z-index: 3;
  pointer-events: none;
}

.weekly-agenda__now-dot {
  position: absolute;
  left: -5px;
  top: -4px;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: var(--mk-tile);
}
</style>
