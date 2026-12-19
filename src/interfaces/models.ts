/*
 * Entidades da clínica no formato que os services entregam ao front.
 *
 * A API serializa os models do Lucid em camelCase (`birthDate`); os services
 * convertem com `withSnakeKeys` (src/utils/api-shape.ts), que acrescenta as
 * chaves em snake_case. Estas interfaces descrevem esse resultado e seguem os
 * models da API (medkit-api/app/models). Colunas que aceitam nulo chegam como
 * `null` no JSON.
 */

type Timestamp = string;

interface Timestamps {
  created_at?: Timestamp;
  updated_at?: Timestamp | null;
  deleted_at?: Timestamp | null;
}

export interface IExam extends Timestamps {
  id: string;
  code?: string | null;
  name: string;
  type?: string | null;
  specialty?: string | null;
  description?: string | null;
  preparation_instructions?: string | null;
  duration_minutes?: number | null;
  tags?: string[] | null;
}

export interface IPatient extends Timestamps {
  id: string;
  name: string;
  document: string;
  birth_date?: Timestamp | null;
  phone?: string | null;
  email?: string | null;
  observations?: string | null;
}

export interface IProcedure extends Timestamps {
  id: string;
  name: string;
  description?: string | null;
  duration_minutes?: number | null;
}

export interface IProfessional extends Timestamps {
  id: string;
  name: string;
  document: string;
  birth_date?: Timestamp | null;
  specialty?: string | null;
  registration_number?: string | null;
  phone?: string | null;
  email?: string | null;
  membership_id?: string | null;
}

/** Agendamento resumido que vem no preload `appointments` do horário. */
export interface IScheduleSlotAppointment {
  id?: string;
  status?: string | null;
  deletedAt?: Timestamp | null;
}

export interface IScheduleSlot {
  id: string;
  professional_id: string;
  start_time: Timestamp;
  end_time: Timestamp;
  status: string;
  notes?: string | null;
  appointments?: IScheduleSlotAppointment[];
  created_at?: Timestamp;
  updated_at?: Timestamp | null;
}

/**
 * Status normalizados em maiúsculas (`normalizeAppointment`): o banco mistura
 * `CANCELLED` do autoagendamento com `cancelled`/`no_show` do legado.
 */
export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface IAppointment extends Timestamps {
  id: string;
  patient_id: string;
  professional_id: string;
  exam_id?: string | null;
  procedure_id?: string | null;
  schedule_slot_id?: string | null;
  start_time: Timestamp;
  end_time: Timestamp;
  status: AppointmentStatus;
  notes?: string | null;
  is_blocked?: boolean;
  closed_at?: Timestamp | null;
  patient?: IPatient | null;
  professional?: IProfessional | null;
  exam?: IExam | null;
  procedure?: IProcedure | null;
  scheduleSlot?: IScheduleSlot | null;
}

// ============================================================
// Payloads de criação/edição (o que os modais enviam)
// ============================================================

/** Campo opcional que o modal manda como `undefined` quando vazio. */
type Optional<T> = T | undefined;

export interface PatientPayload {
  name: string;
  document: string;
  birth_date?: Optional<string>;
  phone?: Optional<string>;
  email?: Optional<string>;
  observations?: Optional<string>;
}

export interface ProfessionalPayload {
  name: string;
  document: string;
  birth_date?: Optional<string>;
  specialty?: Optional<string>;
  registration_number?: Optional<string>;
  phone?: Optional<string>;
  email?: Optional<string>;
}

export interface ProcedurePayload {
  name: string;
  description?: Optional<string>;
  duration_minutes?: Optional<number>;
}

export interface ExamPayload {
  name: string;
  code?: Optional<string>;
  type?: Optional<string>;
  specialty?: Optional<string>;
  description?: Optional<string>;
  preparation_instructions?: Optional<string>;
  duration_minutes?: Optional<number>;
  tags?: Optional<string[]>;
}

export interface AppointmentPayload {
  patient_id: string;
  professional_id: string;
  exam_id?: Optional<string>;
  procedure_id?: Optional<string>;
  schedule_slot_id?: Optional<string>;
  start_time: string;
  end_time: string;
  status: string;
  notes?: Optional<string>;
}
