import { describe, expect, it } from "vitest";
import type {
  CalendarAppointment,
  CalendarSlot
} from "@/components/calendar/calendar.types";
import { professionalColor } from "@/utils/appointment-utils";
import {
  appointmentToEvent,
  appointmentTooltip,
  buildCalendarEvents,
  CANCELLED_EVENT_CLASS,
  FREE_SLOT_EVENT_CLASS,
  freeSlotAt,
  slotToBackgroundEvent,
  visibleHourRange
} from "@/utils/calendar-events";

const PRO_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

function at(hour: number, minute = 0): string {
  return new Date(2026, 11, 18, hour, minute).toISOString();
}

const appointment: CalendarAppointment = {
  id: "a1",
  startTime: at(9),
  endTime: at(9, 45),
  status: "SCHEDULED",
  patient: { name: "Ana Souza" },
  professional: { id: PRO_ID, name: "Dra. Mariana" },
  procedure: { name: "Consulta" }
};

function slot(overrides: Partial<CalendarSlot> = {}): CalendarSlot {
  return {
    id: "s1",
    professionalId: PRO_ID,
    startTime: at(11),
    endTime: at(11, 30),
    status: "AVAILABLE",
    appointments: [],
    ...overrides
  };
}

describe("appointmentToEvent", () => {
  it("usa a cor do profissional, o paciente como título e guarda o agendamento", () => {
    const event = appointmentToEvent(appointment)!;

    expect(event).toMatchObject({
      id: "a1",
      title: "Ana Souza",
      start: appointment.startTime,
      end: appointment.endTime,
      color: professionalColor(PRO_ID),
      className: "",
      extendedProps: { kind: "appointment", appointment }
    });
    expect(event.contrastColor).toMatch(/^#/);
  });

  it("cancelado ganha a classe própria (esmaecido e riscado)", () => {
    const event = appointmentToEvent({ ...appointment, status: "cancelled" })!;
    expect(event.className).toBe(CANCELLED_EVENT_CLASS);
  });

  it("sem paciente o título é o serviço; sem início não vira evento", () => {
    expect(appointmentToEvent({ ...appointment, patient: null })!.title).toBe(
      "Consulta"
    );
    const { startTime: _start, ...withoutStart } = appointment;
    expect(appointmentToEvent(withoutStart)).toBeNull();
  });

  it("tooltip junta paciente, serviço, profissional e status", () => {
    expect(appointmentTooltip(appointment)).toBe(
      "Ana Souza · Consulta · Dra. Mariana · Agendado"
    );
  });
});

describe("horários livres", () => {
  it("livre vira evento de fundo; ocupado ou bloqueado não aparece", () => {
    expect(slotToBackgroundEvent(slot())).toMatchObject({
      id: "slot-s1",
      display: "background",
      className: FREE_SLOT_EVENT_CLASS
    });
    expect(
      slotToBackgroundEvent(
        slot({ appointments: [{ status: "SCHEDULED", deletedAt: null }] })
      )
    ).toBeNull();
    expect(slotToBackgroundEvent(slot({ status: "BLOCKED" }))).toBeNull();
  });

  it("agendamento cancelado não ocupa o horário", () => {
    expect(
      slotToBackgroundEvent(slot({ appointments: [{ status: "CANCELLED" }] }))
    ).not.toBeNull();
  });

  it("um clique dentro do horário livre resolve para ele", () => {
    const slots = [slot(), slot({ id: "s2", status: "BLOCKED" })];

    expect(freeSlotAt(slots, new Date(at(11, 15)))?.id).toBe("s1");
    expect(freeSlotAt(slots, new Date(at(11, 30)))).toBeUndefined();
    expect(freeSlotAt(slots, new Date(at(10, 59)))).toBeUndefined();
  });

  it("buildCalendarEvents junta agendamentos e horários livres", () => {
    const events = buildCalendarEvents([appointment], [slot()]);
    expect(events.map(event => event.id)).toEqual(["a1", "slot-s1"]);
  });
});

describe("visibleHourRange", () => {
  it("padrão 07:00–21:00", () => {
    expect(visibleHourRange([])).toEqual({
      slotMinTime: "07:00:00",
      slotMaxTime: "21:00:00"
    });
  });

  it("amplia para caber o que estiver fora da faixa", () => {
    expect(
      visibleHourRange([
        { startTime: at(6, 30), endTime: at(7) },
        { startTime: at(21), endTime: at(21, 15) }
      ])
    ).toEqual({ slotMinTime: "06:00:00", slotMaxTime: "22:00:00" });
  });
});
