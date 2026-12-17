import type { IAppointment } from "@/interfaces/models";

/*
 * A API serializa os modelos do Lucid em camelCase (`startTime`,
 * `professionalId`, `createdAt`), mas as interfaces do front usam snake_case
 * (`start_time`, ...). Estas funções acrescentam a forma snake_case das chaves
 * de topo sem remover as originais, para quem já lê camelCase continuar igual.
 */

const toSnake = (key: string) =>
  key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);

export function withSnakeKeys<T>(record: unknown): T {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return record as T;
  }
  const result: Record<string, unknown> = { ...record };
  for (const [key, value] of Object.entries(record)) {
    const snake = toSnake(key);
    if (!(snake in result)) result[snake] = value;
  }
  return result as T;
}

/**
 * Agendamento com chaves snake_case e status em maiúsculas: o banco mistura
 * `CANCELLED` (auto-agendamento) com `cancelled`/`no_show` (legado).
 */
export function normalizeAppointment(record: unknown): IAppointment {
  const appointment = withSnakeKeys<IAppointment>(record);
  return {
    ...appointment,
    status: String(appointment.status ?? "")
      .trim()
      .toUpperCase() as IAppointment["status"]
  };
}

/** Bloqueio de agenda gravado como agendamento: não é atendimento. */
export function isAgendaBlock(appointment: IAppointment): boolean {
  return (
    appointment.is_blocked === true ||
    (appointment.status as string) === "BLOCKED"
  );
}
