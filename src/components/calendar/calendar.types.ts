// Formato da agenda usado pelo calendário (AgendaCalendar), pela tabela de
// agendamentos e pelas consultas em services/queries.

export type CalendarAppointment = {
  id: string;
  startTime?: string | Date;
  endTime?: string | Date;
  status?: string;
  patient?: { name?: string; phone?: string | null } | null;
  professional?: { id?: string; name?: string } | null;
  exam?: { name?: string } | null;
  procedure?: { name?: string } | null;
};

export type CalendarSlot = {
  id: string;
  professionalId?: string;
  startTime?: string | Date;
  endTime?: string | Date;
  status?: string;
  appointments?: { deletedAt?: string | null; status?: string | null }[];
};

export type CalendarProfessional = { id: string; name?: string };
