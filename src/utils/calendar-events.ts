import type { EventInput } from "@fullcalendar/vue3";
import type {
  CalendarAppointment,
  CalendarSlot
} from "@/components/calendar/calendar.types";
import {
  isSlotBlocked,
  isSlotTaken,
  professionalColor,
  readableTextColor,
  serviceLabel,
  statusLabel
} from "@/utils/appointment-utils";

/*
 * Conversão dos dados da agenda para eventos do FullCalendar. Fica fora do
 * componente para ser testada sem montar o calendário.
 */

/** Dados do app guardados em `extendedProps` de cada evento. */
export type CalendarEventProps =
  | { kind: "appointment"; appointment: CalendarAppointment }
  | { kind: "slot"; slot: CalendarSlot };

export const CANCELLED_EVENT_CLASS = "mk-cal-event--cancelled";
export const FREE_SLOT_EVENT_CLASS = "mk-cal-slot";

export function isCancelledAppointment(
  appointment: CalendarAppointment
): boolean {
  return String(appointment.status ?? "").toUpperCase() === "CANCELLED";
}

/** Horário livre: nem bloqueado na agenda nem ocupado por agendamento ativo. */
export function isFreeSlot(slot: CalendarSlot): boolean {
  return (
    Boolean(slot.startTime && slot.endTime) &&
    !isSlotBlocked(slot) &&
    !isSlotTaken(slot)
  );
}

/** Texto do tooltip nativo: serviço, profissional e status. */
export function appointmentTooltip(appointment: CalendarAppointment): string {
  return [
    appointment.patient?.name,
    serviceLabel(appointment),
    appointment.professional?.name,
    statusLabel(appointment.status ?? "")
  ]
    .filter(Boolean)
    .join(" · ");
}

export function appointmentToEvent(
  appointment: CalendarAppointment
): EventInput | null {
  if (!appointment.startTime) return null;
  const color = professionalColor(appointment.professional?.id);
  const props: CalendarEventProps = { kind: "appointment", appointment };
  return {
    id: appointment.id,
    title: appointment.patient?.name || serviceLabel(appointment),
    start: appointment.startTime,
    ...(appointment.endTime ? { end: appointment.endTime } : {}),
    color,
    contrastColor: readableTextColor(color),
    className: isCancelledAppointment(appointment) ? CANCELLED_EVENT_CLASS : "",
    extendedProps: props
  };
}

/** Horário livre como faixa de fundo (só nas visões por hora). */
export function slotToBackgroundEvent(slot: CalendarSlot): EventInput | null {
  if (!isFreeSlot(slot)) return null;
  const props: CalendarEventProps = { kind: "slot", slot };
  return {
    id: `slot-${slot.id}`,
    start: slot.startTime!,
    end: slot.endTime!,
    display: "background",
    className: FREE_SLOT_EVENT_CLASS,
    extendedProps: props
  };
}

export function buildCalendarEvents(
  appointments: CalendarAppointment[],
  slots: CalendarSlot[] = []
): EventInput[] {
  const events: EventInput[] = [];
  for (const appointment of appointments) {
    const event = appointmentToEvent(appointment);
    if (event) events.push(event);
  }
  for (const slot of slots) {
    const event = slotToBackgroundEvent(slot);
    if (event) events.push(event);
  }
  return events;
}

/** Horário livre que contém o instante clicado (o primeiro, se houver vários). */
export function freeSlotAt(
  slots: CalendarSlot[],
  date: Date
): CalendarSlot | undefined {
  const time = date.getTime();
  return slots.find(
    slot =>
      isFreeSlot(slot) &&
      new Date(slot.startTime!).getTime() <= time &&
      time < new Date(slot.endTime!).getTime()
  );
}

/**
 * Faixa de horas da grade: 07:00–21:00, ampliada para caber agendamentos e
 * horários livres fora disso. Devolve "HH:00:00" para slotMinTime/slotMaxTime.
 */
export function visibleHourRange(
  items: { startTime?: string | Date; endTime?: string | Date }[],
  defaults = { start: 7, end: 21 }
): { slotMinTime: string; slotMaxTime: string } {
  let start = defaults.start;
  let end = defaults.end;
  for (const item of items) {
    if (item.startTime) {
      start = Math.min(start, new Date(item.startTime).getHours());
    }
    if (item.endTime) {
      const finish = new Date(item.endTime);
      const hour = finish.getHours() + (finish.getMinutes() > 0 ? 1 : 0);
      // Fim à meia-noite (ou no dia seguinte) vira 24h.
      end = Math.max(end, hour === 0 ? 24 : hour);
    }
  }
  const pad = (hour: number) => `${String(hour).padStart(2, "0")}:00:00`;
  return { slotMinTime: pad(start), slotMaxTime: pad(Math.min(end, 24)) };
}
