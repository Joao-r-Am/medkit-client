import type {
  AppointmentStatus,
  IAppointment,
  IScheduleSlot
} from "@/interfaces/models";
import type { SchedulingInviteListItem } from "@/interfaces/scheduling-invite";
import { isSlotTaken, statusLabel } from "@/utils/appointment-utils";
import { toDateKey } from "@/utils/date";

/*
 * Agregações do dashboard da Home. Tudo aqui é puro (sem request nem estado)
 * para poder ser testado isolado; quem busca os dados é `useDashboard`.
 */

export type DashboardPeriod = "7d" | "30d" | "12m";

export const PERIOD_OPTIONS: { label: string; value: DashboardPeriod }[] = [
  { label: "7 dias", value: "7d" },
  { label: "30 dias", value: "30d" },
  { label: "12 meses", value: "12m" }
];

export type DateRange = { from: Date; to: Date };

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/** Período que termina no fim de hoje: 7 ou 30 dias, ou 12 meses cheios até o mês atual. */
export function periodRange(
  period: DashboardPeriod,
  now: Date = new Date()
): DateRange {
  const from = startOfDay(now);
  if (period === "12m") {
    from.setDate(1);
    from.setMonth(from.getMonth() - 11);
  } else {
    from.setDate(from.getDate() - (period === "7d" ? 6 : 29));
  }
  return { from, to: endOfDay(now) };
}

/** Período de comparação: os dias imediatamente antes, ou o mesmo trecho um ano antes. */
export function previousRange(
  period: DashboardPeriod,
  range: DateRange
): DateRange {
  const from = new Date(range.from);
  const to = new Date(range.to);
  if (period === "12m") {
    from.setFullYear(from.getFullYear() - 1);
    to.setFullYear(to.getFullYear() - 1);
  } else {
    const days = period === "7d" ? 7 : 30;
    from.setDate(from.getDate() - days);
    to.setDate(to.getDate() - days);
  }
  return { from, to };
}

function inRange(value: string | Date | null | undefined, range: DateRange) {
  if (!value) return false;
  const time = new Date(value).getTime();
  return time >= range.from.getTime() && time <= range.to.getTime();
}

// Cancelado e não comparecimento não contam como demanda atendida.
const isActive = (appointment: IAppointment) =>
  !["CANCELLED", "NO_SHOW"].includes(String(appointment.status).toUpperCase());

// ------------------------------------------------------------
// Evolução no tempo
// ------------------------------------------------------------

export type TrendBucket = {
  key: string;
  /** Rótulo do eixo ("" quando o eixo fica mais limpo sem ele). */
  label: string;
  /** Título do tooltip, ex.: "qua., 16/12". */
  title: string;
  count: number;
};

const dayTitle = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit"
});
const dayLabel = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit"
});
const weekdayLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const monthTitle = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric"
});

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const clean = (text: string) => text.replace(".", "");

/** Agendamentos por dia (7 e 30 dias) ou por mês (12 meses), contando todos os status. */
export function trendBuckets(
  period: DashboardPeriod,
  range: DateRange,
  appointments: IAppointment[]
): TrendBucket[] {
  const monthly = period === "12m";
  const keyOf = (date: Date) => (monthly ? monthKey(date) : toDateKey(date));

  const buckets: TrendBucket[] = [];
  const cursor = new Date(range.from);
  while (cursor.getTime() <= range.to.getTime()) {
    const index = buckets.length;
    let label: string;
    if (monthly) label = clean(monthLabel.format(cursor));
    else if (period === "7d") label = clean(weekdayLabel.format(cursor));
    else label = index % 5 === 0 ? dayLabel.format(cursor) : "";

    buckets.push({
      key: keyOf(cursor),
      label,
      title: monthly
        ? monthTitle.format(cursor)
        : clean(dayTitle.format(cursor)),
      count: 0
    });
    if (monthly) cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }

  const byKey = new Map(buckets.map(bucket => [bucket.key, bucket]));
  for (const appointment of appointments) {
    const bucket = byKey.get(keyOf(new Date(appointment.start_time)));
    if (bucket) bucket.count += 1;
  }
  return buckets;
}

// ------------------------------------------------------------
// Status
// ------------------------------------------------------------

/**
 * Ordem e cores da rosca (validadas para daltonismo; Concluído é o tom de
 * contexto). "Não compareceu" vem do legado e só aparece quando existe.
 */
export const STATUS_SERIES: {
  status: AppointmentStatus | "NO_SHOW";
  color: string;
  optional?: boolean;
}[] = [
  { status: "CONFIRMED", color: "#2F8A4E" },
  { status: "SCHEDULED", color: "#2370B0" },
  { status: "CANCELLED", color: "#B8432D" },
  { status: "NO_SHOW", color: "#C9932A", optional: true },
  { status: "COMPLETED", color: "#B8A894" }
];

export type StatusSlice = {
  status: string;
  label: string;
  color: string;
  count: number;
};

export function statusBreakdown(appointments: IAppointment[]): StatusSlice[] {
  return STATUS_SERIES.map(({ status, color, optional }) => ({
    status,
    color,
    optional,
    label: statusLabel(status),
    count: appointments.filter(
      appointment => String(appointment.status).toUpperCase() === status
    ).length
  }))
    .filter(slice => !slice.optional || slice.count > 0)
    .map(({ optional: _optional, ...slice }) => slice);
}

// ------------------------------------------------------------
// Rankings (cancelados não contam: medem a demanda que ficou)
// ------------------------------------------------------------

export type RankingItem = {
  id: string;
  name: string;
  count: number;
  kind?: "Exame" | "Procedimento";
};

function topOf(map: Map<string, RankingItem>, limit: number) {
  return [...map.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function rankByProfessional(
  appointments: IAppointment[],
  limit = 5
): RankingItem[] {
  const map = new Map<string, RankingItem>();
  for (const appointment of appointments.filter(isActive)) {
    const id = appointment.professional_id;
    const item = map.get(id) ?? {
      id,
      name: appointment.professional?.name ?? "Profissional",
      count: 0
    };
    item.count += 1;
    map.set(id, item);
  }
  return topOf(map, limit);
}

export function rankByService(
  appointments: IAppointment[],
  limit = 5
): RankingItem[] {
  const map = new Map<string, RankingItem>();
  for (const appointment of appointments.filter(isActive)) {
    const isExam = Boolean(appointment.exam_id);
    const id = isExam
      ? `exam:${appointment.exam_id}`
      : `procedure:${appointment.procedure_id}`;
    if (!appointment.exam_id && !appointment.procedure_id) continue;
    const item = map.get(id) ?? {
      id,
      name:
        (isExam ? appointment.exam?.name : appointment.procedure?.name) ??
        (isExam ? "Exame" : "Procedimento"),
      kind: isExam ? "Exame" : "Procedimento",
      count: 0
    };
    item.count += 1;
    map.set(id, item);
  }
  return topOf(map, limit);
}

// ------------------------------------------------------------
// Horários de pico
// ------------------------------------------------------------

export type HeatmapRow = {
  day: string;
  cells: { hour: number; count: number }[];
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Agendamentos (sem cancelados) por dia da semana × hora. Mostra de 8h a 18h,
 * ampliando se houver atendimento fora disso; domingo só entra se tiver algum.
 */
export function peakHours(appointments: IAppointment[]): HeatmapRow[] {
  const counts = new Map<string, number>();
  let minHour = 8;
  let maxHour = 18;
  let hasSunday = false;

  for (const appointment of appointments.filter(isActive)) {
    const date = new Date(appointment.start_time);
    const day = date.getDay();
    const hour = date.getHours();
    if (day === 0) hasSunday = true;
    minHour = Math.min(minHour, hour);
    maxHour = Math.max(maxHour, hour);
    const key = `${day}:${hour}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const days = hasSunday ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5, 6];
  return days.map(day => ({
    day: WEEKDAYS[day]!,
    cells: Array.from({ length: maxHour - minHour + 1 }, (_, index) => {
      const hour = minHour + index;
      return { hour, count: counts.get(`${day}:${hour}`) ?? 0 };
    })
  }));
}

// ------------------------------------------------------------
// Ocupação da agenda e pontos de atenção
// ------------------------------------------------------------

export type Occupancy = { total: number; taken: number; rate: number | null };

/** Horários cadastrados no período × horários já usados por um agendamento. */
export function occupancy(slots: IScheduleSlot[], range: DateRange): Occupancy {
  const inPeriod = slots.filter(slot => inRange(slot.start_time, range));
  const taken = inPeriod.filter(slot => isSlotTaken(slot)).length;
  return {
    total: inPeriod.length,
    taken,
    rate: inPeriod.length ? Math.round((taken / inPeriod.length) * 100) : null
  };
}

/** Dia mais cheio dos próximos `days` dias (hoje incluso), se passar de `threshold`%. */
export function busiestUpcomingDay(
  slots: IScheduleSlot[],
  now: Date = new Date(),
  { days = 7, threshold = 90 } = {}
): { date: Date; rate: number } | null {
  let best: { date: Date; rate: number } | null = null;
  for (let offset = 0; offset < days; offset += 1) {
    const date = startOfDay(now);
    date.setDate(date.getDate() + offset);
    const { rate } = occupancy(slots, { from: date, to: endOfDay(date) });
    if (rate !== null && rate >= threshold && (!best || rate > best.rate)) {
      best = { date, rate };
    }
  }
  return best;
}

/** Convites de agendamento ainda pendentes que vencem até o fim de hoje. */
export function invitesExpiringToday(
  invites: SchedulingInviteListItem[],
  now: Date = new Date()
): number {
  const range = { from: now, to: endOfDay(now) };
  return invites.filter(
    invite => invite.status === "pending" && inRange(invite.expires_at, range)
  ).length;
}

export function countCreatedIn(
  items: { created_at?: string | Date }[],
  range: DateRange
): number {
  return items.filter(item => inRange(item.created_at, range)).length;
}

/** Variação percentual arredondada; null sem base de comparação. */
export function percentChange(current: number, previous: number | null) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export const formatNumber = (value: number) => value.toLocaleString("pt-BR");
