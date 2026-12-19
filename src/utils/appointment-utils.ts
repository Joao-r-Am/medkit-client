export const STATUS_OPTIONS = [
  { label: "Todos os status", value: "" },
  { label: "Agendado", value: "SCHEDULED" },
  { label: "Confirmado", value: "CONFIRMED" },
  { label: "Concluído", value: "COMPLETED" },
  { label: "Cancelado", value: "CANCELLED" }
];

/** Cores dos status de agendamento (pills do redesign). */
export type StatusTone = { bg: string; text: string; dot: string };

const statusTones: Record<string, StatusTone> = {
  SCHEDULED: { bg: "#EAF0F4", text: "#2A5570", dot: "#2E5A7A" },
  CONFIRMED: { bg: "#E4EDE4", text: "#2E4F38", dot: "#3B6246" },
  COMPLETED: { bg: "#EDE3D2", text: "#4A3B33", dot: "#8A7256" },
  CANCELLED: { bg: "#F8E6E1", text: "#8E3322", dot: "#A33B28" },
  NO_SHOW: { bg: "#F8EDD6", text: "#6E500F", dot: "#8A6516" }
};

const neutralTone: StatusTone = {
  bg: "#F6EFE2",
  text: "#5B4C43",
  dot: "#6F6056"
};

const statusLabelsMap: Record<string, string> = {
  SCHEDULED: "Agendado",
  CONFIRMED: "Confirmado",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  NO_SHOW: "Não compareceu"
};

// O legado grava status em minúsculas (`cancelled`, `no_show`).
const statusKey = (status: string) =>
  String(status ?? "")
    .trim()
    .toUpperCase();

export function statusTone(status: string): StatusTone {
  return statusTones[statusKey(status)] ?? neutralTone;
}

export function statusLabel(status: string) {
  return statusLabelsMap[statusKey(status)] ?? status;
}

export function serviceLabel(appointment: {
  exam?: { name?: string } | null;
  procedure?: { name?: string } | null;
}) {
  return appointment.exam?.name ?? appointment.procedure?.name ?? "-";
}

/** Status que liberam o horário de volta (mesma regra da API). */
const INACTIVE_STATUSES = new Set(["CANCELLED", "NO_SHOW", "COMPLETED"]);

type SlotAppointment = {
  status?: string | null;
  deletedAt?: string | null;
  deleted_at?: string | null;
};

/**
 * O horário tem um agendamento ativo. Igual a `computeDayAvailability` na API:
 * cancelado, falta e concluído não ocupam o horário; excluído também não.
 */
export function isSlotTaken(slot: { appointments?: SlotAppointment[] | null }) {
  return (
    slot.appointments?.some(
      appointment =>
        !appointment.deletedAt &&
        !appointment.deleted_at &&
        !INACTIVE_STATUSES.has(
          String(appointment.status ?? "")
            .trim()
            .toUpperCase()
        )
    ) ?? false
  );
}

/** Horário bloqueado na agenda (`BLOCKED`/`OCCUPIED`): não é oferecido. */
export function isSlotBlocked(slot: { status?: string | null }) {
  const status = String(slot.status ?? "").toUpperCase();
  return status === "BLOCKED" || status === "OCCUPIED";
}

function mixChannel(channel: number, target: number, amount: number) {
  return Math.round(channel + (target - channel) * amount);
}

export function professionalColor(id?: string): string {
  const hex = (id ?? "").replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
  if (hex.length < 6) return "#9CA3AF";
  let r = parseInt(hex.slice(0, 2), 16);
  let g = parseInt(hex.slice(2, 4), 16);
  let b = parseInt(hex.slice(4, 6), 16);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luminance > 215) {
    r = mixChannel(r, 0, 0.3);
    g = mixChannel(g, 0, 0.3);
    b = mixChannel(b, 0, 0.3);
  } else if (luminance < 60) {
    r = mixChannel(r, 255, 0.45);
    g = mixChannel(g, 255, 0.45);
    b = mixChannel(b, 255, 0.45);
  }
  return `#${[r, g, b].map(c => c.toString(16).padStart(2, "0")).join("")}`;
}

export function readableTextColor(color?: string): string {
  const hex = /^#[0-9a-fA-F]{6}$/.test(color ?? "")
    ? (color as string).slice(1)
    : "9ca3af";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? "#1F2937" : "#FFFFFF";
}
