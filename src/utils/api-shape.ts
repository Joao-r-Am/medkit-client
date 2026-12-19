import type {
  IAppointment,
  IExam,
  IPatient,
  IProcedure,
  IProfessional,
  IScheduleSlot
} from "@/interfaces/models";

/*
 * A API serializa os modelos do Lucid em camelCase (`startTime`,
 * `professionalId`, `createdAt`), mas as interfaces do front usam snake_case
 * (`start_time`, ...). Estas funções acrescentam a forma snake_case das chaves
 * de topo sem remover as originais, para quem já lê camelCase continuar igual.
 * Os services chamam os normalizadores abaixo antes de devolver os registros.
 */

const toSnake = (key: string) =>
  key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function withSnakeKeys<T>(record: unknown): T {
  if (!isRecord(record)) {
    return record as T;
  }
  const result: Record<string, unknown> = { ...record };
  for (const [key, value] of Object.entries(record)) {
    const snake = toSnake(key);
    if (!(snake in result)) result[snake] = value;
  }
  return result as T;
}

export const toPatient = (record: unknown) => withSnakeKeys<IPatient>(record);
export const toProfessional = (record: unknown) =>
  withSnakeKeys<IProfessional>(record);
export const toProcedure = (record: unknown) =>
  withSnakeKeys<IProcedure>(record);
export const toExam = (record: unknown) => withSnakeKeys<IExam>(record);
export const toScheduleSlot = (record: unknown) =>
  withSnakeKeys<IScheduleSlot>(record);

/** Relação do preload: converte se veio, mantém `null`/ausente. */
function relation<T>(value: unknown, convert: (record: unknown) => T) {
  return isRecord(value) ? convert(value) : (value as T | null | undefined);
}

/**
 * Agendamento com chaves snake_case (também nas relações do preload) e status
 * em maiúsculas: o banco mistura `CANCELLED` (auto-agendamento) com
 * `cancelled`/`no_show` (legado).
 */
export function normalizeAppointment(record: unknown): IAppointment {
  const appointment = withSnakeKeys<IAppointment>(record);
  const normalized: IAppointment = {
    ...appointment,
    status: String(appointment.status ?? "")
      .trim()
      .toUpperCase() as IAppointment["status"]
  };
  if (!isRecord(record)) return normalized;

  const patient = relation(record.patient, toPatient);
  const professional = relation(record.professional, toProfessional);
  const exam = relation(record.exam, toExam);
  const procedure = relation(record.procedure, toProcedure);
  const scheduleSlot = relation(record.scheduleSlot, toScheduleSlot);
  if (patient !== undefined) normalized.patient = patient;
  if (professional !== undefined) normalized.professional = professional;
  if (exam !== undefined) normalized.exam = exam;
  if (procedure !== undefined) normalized.procedure = procedure;
  if (scheduleSlot !== undefined) normalized.scheduleSlot = scheduleSlot;
  return normalized;
}

/** Bloqueio de agenda gravado como agendamento: não é atendimento. */
export function isAgendaBlock(appointment: IAppointment): boolean {
  return (
    appointment.is_blocked === true ||
    (appointment.status as string) === "BLOCKED"
  );
}
