import services from "./index";
import { getWeekRange, toDateKey } from "@/utils/date";
import type { WeekRange } from "@/utils/date";

/*
 * Queries com cache curto.
 *
 * A navegação adiada (src/utils/navigate.ts) precisa carregar o dado da página
 * de destino ANTES de trocar a tela, senão o usuário vê a página nova vazia. Como
 * o estado das páginas vive em `ref` local — que morre na navegação — esse
 * cache é o que faz a antecipação servir para alguma coisa: quando a página
 * monta, o `onMounted` acerta o cache e não refaz a request.
 *
 * Como a promise é guardada antes do `await`, requisições simultâneas
 * idênticas (as 4 de appointments.vue, os 3 pontos de uma agenda) compartilham
 * uma única ida à API.
 *
 * TTL curto de propósito: o dado é revalidado a cada 30s e qualquer
 * create/update/delete chama `invalidate`, então o usuário nunca vê dado velho
 * por muito tempo.
 */
const TTL = 30_000;

type CacheEntry = {
  at: number;
  promise: Promise<unknown>;
  generation: number;
  controller: AbortController;
};

const cache = new Map<string, CacheEntry>();
let generation = 0;

/**
 * Resposta que chegou depois da troca de clínica (ou de uma invalidação) e
 * portanto não pode ser usada. Quem chama `cached` deve ignorá-la com
 * `isStaleError`, sem transformá-la em erro de tela.
 */
export class StaleClinicError extends Error {
  constructor() {
    super("Contexto de clínica alterado durante a consulta.");
    this.name = "StaleClinicError";
  }
}

export function isStaleError(error: unknown): boolean {
  return (
    error instanceof StaleClinicError ||
    (error instanceof Error && error.name === "StaleClinicError")
  );
}

function isObsolete(entry: CacheEntry): boolean {
  return entry.generation !== generation || entry.controller.signal.aborted;
}

/** Chaves sempre incluem a clínica ativa para impedir vazamento entre tenants. */
export function clinicScope(): string {
  if (typeof window === "undefined") return "sem-contexto";
  try {
    const raw = window.localStorage.getItem("clinic");
    const parsed = raw ? (JSON.parse(raw) as { clinic_id?: string }) : null;
    return parsed?.clinic_id ?? "sem-contexto";
  } catch {
    return "sem-contexto";
  }
}

function scoped(key: string): string {
  return `${clinicScope()}:${key}`;
}

export function cached<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = TTL
): Promise<T> {
  const scopedKey = scoped(key);
  const hit = cache.get(scopedKey);
  if (hit && !isObsolete(hit) && Date.now() - hit.at < ttl) {
    return hit.promise as Promise<T>;
  }

  const controller = new AbortController();
  const entryGeneration = generation;
  const obsolete = () =>
    entryGeneration !== generation || controller.signal.aborted;

  const promise = Promise.resolve()
    .then(() => fetcher())
    .then(
      value => {
        if (obsolete()) throw new StaleClinicError();
        return value;
      },
      error => {
        if (obsolete()) throw new StaleClinicError();
        throw error;
      }
    );

  cache.set(scopedKey, {
    at: Date.now(),
    promise,
    generation: entryGeneration,
    controller
  });

  // Erro nunca fica em cache: a próxima navegação precisa tentar de novo.
  promise.catch(() => {
    if (cache.get(scopedKey)?.promise === promise) cache.delete(scopedKey);
  });

  return promise;
}

/** Descarta a chave e todas as derivadas (`prefixo:*`) da clínica ativa. */
export function invalidate(prefix: string) {
  const target = scoped(prefix);

  // Remover durante a iteração de um Map é seguro: o iterador segue a ordem
  // de inserção e não volta a chaves já visitadas.
  for (const [key, entry] of cache) {
    if (key === target || key.startsWith(`${target}:`)) {
      entry.controller.abort();
      cache.delete(key);
    }
  }
}

/**
 * Descarta todo o cache. Usado na troca de clínica e no logout: a geração
 * invalida também as promises já em voo, que terminam em `StaleClinicError`.
 */
export function clearCache(): void {
  generation += 1;
  for (const entry of cache.values()) entry.controller.abort();
  cache.clear();
}

const APPOINTMENT_PRELOAD = "patient,professional,exam,procedure";

type AppointmentFilters = {
  professionalIds: string[];
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
};

function appointmentKey(variant: string, filters: AppointmentFilters): string {
  const ids = [...filters.professionalIds].sort().join(",");

  return `appointments:${variant}:${ids}:${filters.dateFrom ?? ""}:${filters.dateTo ?? ""}`;
}

function listRequest(filters: AppointmentFilters) {
  return services.appointments.getAll({
    preload: APPOINTMENT_PRELOAD,
    limit: 500,
    ...(filters.professionalIds.length > 0
      ? { professionalIds: filters.professionalIds }
      : {}),
    ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
    ...(filters.dateTo ? { dateTo: filters.dateTo } : {})
  });
}

/**
 * Estado inicial dos filtros de /appointments. Serve tanto como default do
 * prefetch quanto como valor inicial da página, para que a antecipação da
 * primeira navegação e o `onMounted` caiam na MESMA chave de cache.
 */
export function defaultAppointmentFilters(): AppointmentFilters {
  const { from, to } = getWeekRange();

  return {
    professionalIds: [],
    dateFrom: toDateKey(from),
    dateTo: toDateKey(to)
  };
}

function weeklyRequest(professionalIds: string[], range: WeekRange) {
  return services.appointments.getAll({
    preload: APPOINTMENT_PRELOAD,
    limit: 500,
    dateFrom: range.from.toISOString(),
    dateTo: range.to.toISOString(),
    ...(professionalIds.length > 0 ? { professionalIds } : {})
  });
}

export function loadCalendarData(filters: AppointmentFilters) {
  return cached(appointmentKey("calendario", filters), () =>
    listRequest(filters)
  );
}

export function loadTableData(filters: AppointmentFilters) {
  return cached(appointmentKey("tabela", filters), () => listRequest(filters));
}

export function loadWeeklyData(professionalIds: string[], range: WeekRange) {
  const key = `appointments:semana:${[...professionalIds].sort().join(",")}:${range.from.getTime()}:${range.to.getTime()}`;

  return cached(key, () => weeklyRequest(professionalIds, range));
}

export function loadScheduleSlots() {
  return cached("scheduleSlots", () =>
    services.scheduleSlots.getAll({ limit: 500 })
  );
}

export function loadProfessionalOptions() {
  return cached("professionals:options", () =>
    services.professionals.getAll({ limit: 200 })
  );
}

export function loadAppointmentsPage(
  filters: AppointmentFilters,
  range: WeekRange
) {
  return Promise.all([
    loadCalendarData(filters),
    loadTableData(filters),
    loadWeeklyData(filters.professionalIds, range),
    loadScheduleSlots(),
    loadProfessionalOptions()
  ]);
}

export function loadDashboard() {
  return cached("dashboard", async () => {
    const [patients, appointments] = await Promise.all([
      services.patients.getAll().catch(error => {
        if (isStaleError(error)) return [];
        throw error;
      }),
      services.appointments.getAll().catch(error => {
        if (isStaleError(error)) return [];
        throw error;
      })
    ]);

    return { patients: patients ?? [], appointments: appointments ?? [] };
  });
}

/**
 * Quantos atendimentos a clínica ativa tem hoje (cancelados não contam).
 * Alimenta o contador do item "Agendamentos" do menu. A chave começa com
 * `appointments`, então o `invalidate("appointments")` que as telas chamam ao
 * salvar um agendamento também zera este cache.
 */
export function loadTodayAppointmentsCount(now: Date = new Date()) {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  const to = new Date(now);
  to.setHours(23, 59, 59, 999);

  return cached(`appointments:today:${toDateKey(now)}`, async () => {
    const appointments = (await services.appointments.getAll({
      limit: 500,
      dateFrom: from.toISOString(),
      dateTo: to.toISOString()
    })) as { status?: string | null }[] | null;

    return (appointments ?? []).filter(
      appointment => appointment.status !== "CANCELLED"
    ).length;
  });
}

export function loadPatients() {
  return cached("patients", () =>
    services.patients.getAll({ limit: 20, offset: 0 })
  );
}

export function loadProfessionals() {
  return cached("registrations:professionals", () =>
    services.professionals.getAll({ page: 1, limit: 100 })
  );
}

export function loadProcedures() {
  return cached("registrations:procedures", () =>
    services.procedures.getAll({ page: 1, limit: 100 })
  );
}

export function loadExams() {
  return cached("registrations:exams", () =>
    services.exams.getAll({ page: 1, limit: 100 })
  );
}

// ============================================================
// Prefetch por rota
//
// Usado pela navegação adiada (src/utils/navigate.ts) antes do `router.push`.
// O estado inicial dos filtros de /appointments é o mesmo usado pela página,
// então a antecipação da primeira navegação e o `onMounted` caem na mesma chave
// de cache — a página abre populada, sem nenhuma request extra.
// ============================================================

const ROUTE_PREFETCH: Record<string, () => Promise<unknown>> = {
  "/": loadDashboard,
  "/appointments": () =>
    loadAppointmentsPage(defaultAppointmentFilters(), getWeekRange()),
  "/patients": loadPatients,
  "/registrations/professionals": loadProfessionals,
  "/registrations/procedures": loadProcedures,
  "/registrations/exams": loadExams
};

export function prefetchRoute(path: string): Promise<unknown> {
  const load = ROUTE_PREFETCH[path];
  if (!load) return Promise.resolve();

  return load().catch(error => {
    if (isStaleError(error)) return;
    throw error;
  });
}
