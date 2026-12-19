import services from "./index";
import { getWeekRange, toDateKey } from "@/utils/date";
import type {
  IAppointment,
  IPatient,
  IScheduleSlot
} from "@/interfaces/models";
import type { SchedulingInviteListItem } from "@/interfaces/scheduling-invite";
import type {
  CalendarAppointment,
  CalendarProfessional,
  CalendarSlot
} from "@/components/calendar/calendar.types";
import { MembershipStatus } from "@/interfaces/clinic";
import type { DateRange } from "@/utils/dashboard";
import {
  isAgendaBlock,
  normalizeAppointment,
  withSnakeKeys
} from "@/utils/api-shape";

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

export type AgendaQuery = {
  professionalIds: string[];
  /** Início do período (inclusive). */
  from: Date;
  /** Fim do período (inclusive): use o fim do dia, a API compara `<=`. */
  to: Date;
};

/** Fim do dia de `date` (23:59:59.999, horário local). */
function endOfDay(date: Date): Date {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

/**
 * Período padrão da Tabela: a semana corrente (segunda a domingo). Também é o
 * do prefetch, para a primeira navegação e o `onMounted` caírem na MESMA chave.
 */
export function defaultAgendaQuery(): AgendaQuery {
  const { from, to } = getWeekRange();
  return { professionalIds: [], from, to: endOfDay(to) };
}

/** Converte um intervalo "YYYY-MM-DD" (FilterDateRange) em limites de dia. */
export function dateKeysToRange(fromKey: string, toKey: string): DateRange {
  const [fy, fm, fd] = fromKey.split("-").map(Number);
  const [ty, tm, td] = toKey.split("-").map(Number);
  return {
    from: new Date(fy ?? 0, (fm ?? 1) - 1, fd ?? 1),
    to: endOfDay(new Date(ty ?? 0, (tm ?? 1) - 1, td ?? 1))
  };
}

/**
 * Agendamentos do período, em TODAS as páginas (a API corta em 100 por
 * página), com paciente, profissional e serviço. Tabela, Calendário e Semana
 * usam o mesmo loader; a chave começa com `appointments`, então salvar ou
 * excluir em qualquer tela (`invalidate("appointments")`) recarrega todas.
 */
export function loadAgenda(query: AgendaQuery) {
  const ids = [...query.professionalIds].sort().join(",");
  const key = `appointments:agenda:${ids}:${query.from.getTime()}:${query.to.getTime()}`;

  return cached(key, () =>
    fetchAllPages<CalendarAppointment>(
      page =>
        services.appointments.getList({
          page,
          limit: PAGE_LIMIT,
          preload: APPOINTMENT_PRELOAD,
          dateFrom: query.from.toISOString(),
          dateTo: query.to.toISOString(),
          ...(query.professionalIds.length > 0
            ? { professionalIds: query.professionalIds }
            : {})
        }) as Promise<PagedResponse<CalendarAppointment>>
    ).then(result => ({
      truncated: result.truncated,
      // bloqueio de agenda gravado como agendamento não é atendimento
      items: result.items.filter(
        item => !isAgendaBlock(normalizeAppointment(item))
      )
    }))
  );
}

/** Horários cadastrados (todas as páginas), com os agendamentos de cada um. */
export function loadScheduleSlots(): Promise<CalendarSlot[]> {
  return loadAllScheduleSlots().then(
    result => result.items as unknown as CalendarSlot[]
  );
}

export function loadProfessionalOptions() {
  return cached("professionals:options", () =>
    fetchUntilShort<CalendarProfessional>(
      page =>
        services.professionals.getAll({ page, limit: PAGE_LIMIT }) as Promise<
          CalendarProfessional[]
        >
    )
  );
}

function dayBounds(day: Date): { from: Date; to: Date } {
  const from = new Date(day);
  from.setHours(0, 0, 0, 0);
  const to = new Date(day);
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

/**
 * Agenda de um dia (Home), em ordem de horário. A chave começa com
 * `appointments`: salvar um agendamento em qualquer tela invalida a Home.
 */
export function loadDayAppointments(day: Date = new Date()) {
  const { from, to } = dayBounds(day);

  return cached(`appointments:day:${toDateKey(day)}`, async () => {
    const { items } = await fetchAllPages<unknown>(page =>
      services.appointments.getList({
        page,
        limit: PAGE_LIMIT,
        preload: APPOINTMENT_PRELOAD,
        dateFrom: from.toISOString(),
        dateTo: to.toISOString()
      })
    );
    const appointments = items.map(normalizeAppointment);

    return [...appointments].sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );
  });
}

/**
 * Pacientes mais recentes e o total cadastrado (Home). Chave sob `patients`:
 * criar/editar/excluir paciente já chama `invalidate("patients")`.
 */
export function loadRecentPatients(limit = 5) {
  return cached(`patients:recent:${limit}`, async () => {
    const { data, total } = await services.patients.getPage({ page: 1, limit });
    return { items: data as IPatient[], total };
  });
}

export type TeamSummary = { activeMembers: number; pendingInvites: number };

/** Equipe ativa e convites pendentes da clínica (Home; exige `team.read`). */
export function loadTeamSummary(clinicId: string) {
  return cached(`team:summary:${clinicId}`, async (): Promise<TeamSummary> => {
    const [members, invitations] = await Promise.all([
      services.clinics.members(clinicId),
      services.invitations.list(clinicId, "pending")
    ]);
    return {
      activeMembers: members.filter(
        member => member.status === MembershipStatus.ACTIVE
      ).length,
      // a API guarda convite expirado como "pending"
      pendingInvites: invitations.filter(
        invitation => new Date(invitation.expires_at).getTime() > Date.now()
      ).length
    };
  });
}

// ============================================================
// Dashboard da Home
//
// A API limita cada página a 100 itens (MAX_LIMIT em crud-query.ts) e ainda
// não tem endpoint de agregação, então os números do dashboard saem de listas
// percorridas página a página. Teto de MAX_PAGES para não pesar em clínicas
// grandes: acima dele o resultado vem marcado como `truncated`.
// ============================================================

const PAGE_LIMIT = 100;
const MAX_PAGES = 30;

type PagedResponse<T> = {
  data?: T[];
  meta?: { total?: number; last_page?: number; lastPage?: number };
};

export type AllPages<T> = { items: T[]; truncated: boolean };

async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PagedResponse<T>>
): Promise<AllPages<T>> {
  const first = await fetchPage(1);
  const lastPage = Number(first.meta?.last_page ?? first.meta?.lastPage ?? 1);
  const pages = Math.min(lastPage, MAX_PAGES);
  const rest = await Promise.all(
    Array.from({ length: Math.max(pages - 1, 0) }, (_, index) =>
      fetchPage(index + 2)
    )
  );
  return {
    items: [first, ...rest].flatMap(page => page.data ?? []),
    truncated: lastPage > MAX_PAGES
  };
}

/**
 * Para listas cujo serviço devolve só o array (sem `meta`): pede página a
 * página até vir uma incompleta.
 */
async function fetchUntilShort<T>(
  fetchPage: (page: number) => Promise<T[] | null | undefined>
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const batch = (await fetchPage(page)) ?? [];
    items.push(...batch);
    if (batch.length < PAGE_LIMIT) break;
  }
  return items;
}

const rangeKey = (range: DateRange) =>
  `${range.from.getTime()}:${range.to.getTime()}`;

/**
 * Todos os agendamentos com início no período (com profissional e serviço),
 * já normalizados e sem os bloqueios de agenda.
 */
export function loadAppointmentsRange(range: DateRange) {
  return cached(`appointments:range:${rangeKey(range)}`, async () => {
    const result = await fetchAllPages<unknown>(page =>
      services.appointments.getList({
        page,
        limit: PAGE_LIMIT,
        preload: "professional,exam,procedure",
        dateFrom: range.from.toISOString(),
        dateTo: range.to.toISOString()
      })
    );
    return {
      truncated: result.truncated,
      items: result.items
        .map(normalizeAppointment)
        .filter(appointment => !isAgendaBlock(appointment))
    };
  });
}

/** Só o total de agendamentos do período (uma request, lê `meta.total`). */
export function countAppointments(range: DateRange) {
  return cached(`appointments:count:${rangeKey(range)}`, async () => {
    const response = (await services.appointments.getList({
      page: 1,
      limit: 1,
      dateFrom: range.from.toISOString(),
      dateTo: range.to.toISOString()
    })) as PagedResponse<IAppointment>;
    return Number(response.meta?.total ?? response.data?.length ?? 0);
  });
}

/** Todos os horários livres cadastrados, com os agendamentos de cada um. */
export function loadAllScheduleSlots() {
  return cached("scheduleSlots:all", () =>
    fetchAllPages<unknown>(page =>
      services.scheduleSlots.getPage({ page, limit: PAGE_LIMIT })
    ).then(result => ({
      truncated: result.truncated,
      items: result.items.map(slot => withSnakeKeys<IScheduleSlot>(slot))
    }))
  );
}

/**
 * Pacientes criados desde `from` e o total da base. A API lista do mais novo
 * para o mais antigo, então para de paginar ao passar de `from`.
 */
export function loadPatientsSince(from: Date) {
  return cached(`patients:since:${toDateKey(from)}`, async () => {
    const created: IPatient[] = [];
    let total = 0;
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const result = await services.patients.getPage({
        page,
        limit: PAGE_LIMIT
      });
      const items = result.data.map(item => withSnakeKeys<IPatient>(item));
      if (page === 1) total = result.total;
      created.push(...items);
      const oldest = items[items.length - 1]?.created_at;
      if (
        items.length < PAGE_LIMIT ||
        !oldest ||
        new Date(oldest).getTime() < from.getTime()
      ) {
        break;
      }
    }
    return { created, total };
  });
}

export function loadSchedulingInvites() {
  return cached(
    "schedulingInvites",
    async () =>
      ((await services.schedulingInvites.getAll()) ??
        []) as SchedulingInviteListItem[]
  );
}

/** Prefetch da Home: agenda do dia (o dashboard carrega ao montar). */
export function loadHome() {
  return loadDayAppointments();
}

/**
 * Quantos atendimentos a clínica ativa tem hoje (cancelados não contam).
 * Alimenta o contador do item "Agendamentos" do menu. A chave começa com
 * `appointments`, então o `invalidate("appointments")` que as telas chamam ao
 * salvar um agendamento também zera este cache.
 */
export function loadTodayAppointmentsCount(now: Date = new Date()) {
  const { from, to } = dayBounds(now);

  return cached(`appointments:today:${toDateKey(now)}`, async () => {
    const { items } = await fetchAllPages<unknown>(page =>
      services.appointments.getList({
        page,
        limit: PAGE_LIMIT,
        dateFrom: from.toISOString(),
        dateTo: to.toISOString()
      })
    );

    // status normalizado: o legado grava `cancelled` em minúsculas
    return items
      .map(normalizeAppointment)
      .filter(
        appointment =>
          appointment.status !== "CANCELLED" && !isAgendaBlock(appointment)
      ).length;
  });
}

// ============================================================
// Cadastros
//
// Pacientes, profissionais e procedimentos são da clínica e cabem na memória:
// vêm todas as páginas (a API corta em 100 por página) e a busca/filtros são
// locais. Exames são o catálogo TUSS global, grande demais para isso: paginam
// no servidor, e a busca usa `/selects` (única rota da API com `q`).
// Os registros vêm com chaves em snake_case (a API serializa em camelCase).
// ============================================================

export type RegistryRow = Record<string, unknown>;

function loadRegistry(
  key: string,
  fetchPage: (page: number) => Promise<PagedResponse<unknown>>
): Promise<AllPages<RegistryRow>> {
  return cached(key, () =>
    fetchAllPages<unknown>(fetchPage).then(result => ({
      truncated: result.truncated,
      items: result.items.map(item => withSnakeKeys<RegistryRow>(item))
    }))
  );
}

export function loadPatients() {
  return loadRegistry("patients:all", page =>
    services.patients.getList({ page, limit: PAGE_LIMIT })
  );
}

export function loadProfessionals() {
  return loadRegistry("registrations:professionals", page =>
    services.professionals.getList({ page, limit: PAGE_LIMIT })
  );
}

export function loadProcedures() {
  return loadRegistry("registrations:procedures", page =>
    services.procedures.getList({ page, limit: PAGE_LIMIT })
  );
}

export type ExamsQuery = { page: number; limit: number; search: string };

/** `total` é null na busca: o `/selects` não devolve o total. */
export type ExamsPage = { items: RegistryRow[]; total: number | null };

export const EXAM_SEARCH_LIMIT = 100;

export function defaultExamsQuery(): ExamsQuery {
  return { page: 1, limit: 10, search: "" };
}

export function loadExamsPage(query: ExamsQuery): Promise<ExamsPage> {
  const search = query.search.trim();
  if (search) {
    return cached(`registrations:exams:search:${search.toLowerCase()}`, () =>
      services.selects
        .getAll({
          resource: "exams",
          q: search,
          order: "name",
          page: 1,
          limit: EXAM_SEARCH_LIMIT
        })
        .then(items => ({
          items: items.map(item => withSnakeKeys<RegistryRow>(item)),
          total: null
        }))
    );
  }
  return cached(`registrations:exams:page:${query.page}:${query.limit}`, () =>
    services.exams
      .getList({ page: query.page, limit: query.limit })
      .then(response => ({
        items: (response.data ?? []).map(item =>
          withSnakeKeys<RegistryRow>(item)
        ),
        total: Number(response.meta?.total ?? response.data?.length ?? 0)
      }))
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
  "/": loadHome,
  "/appointments": () =>
    Promise.all([loadAgenda(defaultAgendaQuery()), loadProfessionalOptions()]),
  "/patients": loadPatients,
  "/registrations/professionals": loadProfessionals,
  "/registrations/procedures": loadProcedures,
  "/registrations/exams": () => loadExamsPage(defaultExamsQuery())
};

export function prefetchRoute(path: string): Promise<unknown> {
  const load = ROUTE_PREFETCH[path];
  if (!load) return Promise.resolve();

  return load().catch(error => {
    if (isStaleError(error)) return;
    throw error;
  });
}
