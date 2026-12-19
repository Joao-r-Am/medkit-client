<template>
  <!-- No desktop o calendário ocupa a janela; no celular a página rola -->
  <AppLayout title="Agendamentos" :fit="view !== 'tabela' && !compact">
    <div class="mk-agenda">
      <PageHeader title="Agendamentos" :subtitle="subtitle">
        <template #actions>
          <q-btn
            v-if="can('scheduling_invites.write')"
            class="mk-btn-secondary"
            icon="sym_o_link"
            :label="compact ? 'Convite' : 'Enviar convite'"
            data-test="agenda-invite"
            @click="openInviteModal"
          />
          <q-btn
            v-if="canWrite"
            color="primary"
            icon="sym_o_add"
            :label="compact ? 'Agendar' : 'Novo agendamento'"
            data-test="agenda-new"
            @click="createAppointment"
          />
        </template>
      </PageHeader>

      <div class="mk-agenda__bar">
        <q-btn-toggle
          :model-value="view"
          :options="VIEW_OPTIONS"
          no-caps
          unelevated
          class="mk-segment mk-agenda__views"
          color="transparent"
          text-color="grey-9"
          toggle-color="white"
          toggle-text-color="dark"
          aria-label="Visualização da agenda"
          data-test="agenda-view"
          @update:model-value="setView"
        />
        <q-btn
          v-if="compact"
          class="mk-btn-secondary"
          icon="sym_o_tune"
          :label="filtersButtonLabel"
          data-test="agenda-filters-open"
          @click="filtersOpen = true"
        />
      </div>

      <ListToolbar
        v-model:search="search"
        search-placeholder="Buscar paciente"
        :chips="compact ? [] : STATUS_CHIPS"
        :chip="status"
        chips-label="Status"
        :clearable="!compact && hasFilters"
        @update:chip="value => (status = value)"
        @clear="clearFilters"
      >
        <template v-if="!compact">
          <FilterDoctor
            v-model="professionalIds"
            class="mk-agenda__doctor"
            :professionals="professionals"
          />
          <FilterDateRange
            v-if="view === 'tabela'"
            class="mk-agenda__dates"
            :model-value="dateRange"
            @update:model-value="setDateRange"
          />
        </template>
      </ListToolbar>

      <p
        v-if="summary && !loading[view] && !hasError"
        class="mk-agenda__summary"
        data-test="agenda-summary"
      >
        {{ summary }}
      </p>

      <p
        v-if="truncated"
        class="mk-agenda__notice"
        data-test="agenda-truncated"
      >
        Período com muitos agendamentos: só os 3.000 primeiros aparecem. Reduza
        o período ou filtre por profissional.
      </p>

      <div v-if="hasError" class="mk-agenda__error" data-test="agenda-error">
        <q-icon name="sym_o_error" size="28px" />
        <p>Não foi possível carregar os agendamentos.</p>
        <q-btn
          class="mk-btn-secondary"
          label="Tentar de novo"
          @click="reload"
        />
      </div>

      <div v-else class="mk-agenda__panel">
        <AppointmentsTable
          v-show="view === 'tabela'"
          :loading="loading.tabela"
          :appointments="tableRows"
          :can-write="canWrite"
          @edit="editAppointment"
          @remove="deleteAppointment"
        />

        <!--
          O calendário só monta na primeira visita (v-if) e depois fica vivo
          (v-show): guarda o período e a visão em que o usuário está.
        -->
        <AgendaCalendar
          v-if="visited.calendario"
          v-show="view === 'calendario'"
          :appointments="calendarRows"
          :slots="calendarSlots"
          :can-write="canWrite"
          :initial-view="calendarView"
          @edit="editAppointment"
          @create="createAt"
          @create-from-slot="createFromSlot"
          @range-change="onRangeChange"
          @view-change="onCalendarViewChange"
        />
      </div>
    </div>

    <!-- Celular: filtros numa folha de baixo -->
    <q-dialog v-model="filtersOpen" position="bottom" full-width>
      <div class="mk-agenda__sheet" data-test="agenda-filters-sheet">
        <div class="mk-agenda__sheet-head">
          <h2>Filtros</h2>
          <q-btn
            flat
            round
            class="mk-icon-btn"
            icon="sym_o_close"
            aria-label="Fechar filtros"
            @click="filtersOpen = false"
          />
        </div>
        <FilterDoctor
          v-model="professionalIds"
          :professionals="professionals"
        />
        <FilterDateRange
          v-if="view === 'tabela'"
          :model-value="dateRange"
          @update:model-value="setDateRange"
        />
        <div class="mk-agenda__sheet-chips" role="group" aria-label="Status">
          <button
            v-for="chip in STATUS_CHIPS"
            :key="chip.value"
            type="button"
            class="mk-chip"
            :class="{ 'mk-chip--active': chip.value === status }"
            :aria-pressed="chip.value === status"
            @click="status = chip.value"
          >
            {{ chip.label }}
          </button>
        </div>
        <div class="mk-agenda__sheet-actions">
          <q-btn
            flat
            color="primary"
            label="Limpar filtros"
            :disable="!hasFilters"
            @click="clearFilters"
          />
          <q-btn
            color="primary"
            label="Ver agenda"
            @click="filtersOpen = false"
          />
        </div>
      </div>
    </q-dialog>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { useRoute, useRouter } from "vue-router";
import AppLayout from "@/components/layout/AppLayout.vue";
import AgendaCalendar, {
  parseCalendarView,
  type CalendarViewKey
} from "@/components/calendar/AgendaCalendar.vue";
import type {
  CalendarAppointment,
  CalendarProfessional,
  CalendarSlot
} from "@/components/calendar/calendar.types";
import FilterDateRange from "@/components/filters/FilterDateRange.vue";
import FilterDoctor from "@/components/filters/FilterDoctor.vue";
import ModalAppointmentEdit from "@/components/modals/ModalAppointmentEdit.vue";
import ModalInviteCreate from "@/components/modals/ModalInviteCreate.vue";
import AppointmentsTable from "@/components/tables/AppointmentsTable.vue";
import ListToolbar, { type ToolbarChip } from "@/components/ui/ListToolbar.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import { useCompact } from "@/composables/useCompact";
import { useSession } from "@/composables/useSession";
import services from "@/services";
import { subscribe } from "@/services/clinic-lifecycle";
import {
  dateKeysToRange,
  defaultAgendaQuery,
  invalidate,
  isStaleError,
  loadAgenda,
  loadProfessionalOptions,
  loadScheduleSlots,
  type AgendaQuery
} from "@/services/queries";
import { confirmDelete } from "@/utils/confirm";
import { toDateKey } from "@/utils/date";
import { plural } from "@/utils/format";
import toasty from "@/utils/toast";

defineOptions({ name: "AppointmentsPage" });

type View = "tabela" | "calendario";
type Range = { from: Date; to: Date };

const VIEW_OPTIONS: { label: string; value: View }[] = [
  { label: "Tabela", value: "tabela" },
  { label: "Calendário", value: "calendario" }
];

const STATUS_CHIPS: ToolbarChip[] = [
  { label: "Todos", value: "" },
  { label: "Agendado", value: "SCHEDULED" },
  { label: "Confirmado", value: "CONFIRMED" },
  { label: "Concluído", value: "COMPLETED" },
  { label: "Cancelado", value: "CANCELLED" }
];

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const compact = useCompact();
const { can } = useSession();

const canWrite = computed(() => can("appointments.write"));

// ------------------------------------------------------------------
// Vista (na URL: `?view=calendario&cal=semana`). Links antigos com
// `?view=semana` abrem o calendário na visão Semana.
// ------------------------------------------------------------------

function parseView(value: unknown): View {
  return value === "calendario" || value === "semana" ? "calendario" : "tabela";
}

const view = ref<View>(parseView(route.query?.view));
const calendarView = ref<CalendarViewKey | null>(
  route.query?.view === "semana"
    ? "semana"
    : parseCalendarView(route.query?.cal)
);
const visited = reactive<Record<View, boolean>>({
  tabela: true,
  calendario: view.value === "calendario"
});

function setView(next: View) {
  if (next === view.value) return;
  view.value = next;
  visited[next] = true;
  void router.replace({
    query: {
      ...route.query,
      view: next === "tabela" ? undefined : next,
      cal: next === "tabela" ? undefined : (calendarView.value ?? undefined)
    }
  });
}

function onCalendarViewChange(next: CalendarViewKey) {
  calendarView.value = next;
  if (view.value !== "calendario" || route.query?.cal === next) return;
  void router.replace({
    query: { ...route.query, view: "calendario", cal: next }
  });
}

// ------------------------------------------------------------------
// Filtros: profissional e período vão para a API; busca e status são
// locais (a API não filtra por eles) e valem para as três vistas.
// ------------------------------------------------------------------

function defaultDateRange() {
  const { from, to } = defaultAgendaQuery();
  return { from: toDateKey(from), to: toDateKey(to) };
}

const search = ref("");
const status = ref("");
const professionalIds = ref<string[]>([]);
const dateRange = ref<{ from: string | undefined; to: string | undefined }>(
  defaultDateRange()
);
const filtersOpen = ref(false);

const isDefaultRange = computed(() => {
  const initial = defaultDateRange();
  return (
    dateRange.value.from === initial.from && dateRange.value.to === initial.to
  );
});

const activeFilterCount = computed(
  () =>
    (search.value.trim() ? 1 : 0) +
    (status.value ? 1 : 0) +
    (professionalIds.value.length ? 1 : 0) +
    (view.value === "tabela" && !isDefaultRange.value ? 1 : 0)
);

const hasFilters = computed(() => activeFilterCount.value > 0);

const filtersButtonLabel = computed(() =>
  activeFilterCount.value ? `Filtros (${activeFilterCount.value})` : "Filtros"
);

function setDateRange(range: {
  from: string | undefined;
  to: string | undefined;
}) {
  // Só busca com o período completo; "De" sozinho espera o "Até".
  dateRange.value = range;
}

function clearFilters() {
  search.value = "";
  status.value = "";
  professionalIds.value = [];
  dateRange.value = defaultDateRange();
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function applyLocalFilters(
  items: CalendarAppointment[]
): CalendarAppointment[] {
  const term = normalize(search.value.trim());
  return items.filter(item => {
    if (
      status.value &&
      String(item.status ?? "").toUpperCase() !== status.value
    ) {
      return false;
    }
    return !term || normalize(item.patient?.name ?? "").includes(term);
  });
}

// ------------------------------------------------------------------
// Dados
// ------------------------------------------------------------------

const professionals = ref<CalendarProfessional[]>([]);
const slots = ref<CalendarSlot[]>([]);
const results = reactive<Record<View, CalendarAppointment[]>>({
  tabela: [],
  calendario: []
});
const truncatedBy = reactive<Record<View, boolean>>({
  tabela: false,
  calendario: false
});
const loading = reactive<Record<View, boolean>>({
  tabela: true,
  calendario: true
});
const hasError = ref(false);

/** Período visível no calendário (mês, semana, dia ou lista). */
const calendarRange = ref<Range | null>(null);

const tableRange = computed<Range>(() => {
  const { from, to } = dateRange.value;
  if (from && to) return dateKeysToRange(from, to);
  const fallback = defaultAgendaQuery();
  return { from: fallback.from, to: fallback.to };
});

function queryFor(target: View): AgendaQuery | null {
  const range = target === "tabela" ? tableRange.value : calendarRange.value;
  if (!range) return null;
  return { professionalIds: professionalIds.value, ...range };
}

// Ordem de chegada: descarta a resposta de um filtro/período já trocado.
const requestSeq: Record<View, number> = {
  tabela: 0,
  calendario: 0
};

async function fetchView(target: View) {
  const query = queryFor(target);
  if (!query) return;
  const seq = ++requestSeq[target];
  loading[target] = true;
  try {
    const result = await loadAgenda(query);
    if (seq !== requestSeq[target]) return;
    results[target] = result.items;
    truncatedBy[target] = result.truncated;
  } catch (error) {
    if (isStaleError(error) || seq !== requestSeq[target]) return;
    hasError.value = true;
  } finally {
    if (seq === requestSeq[target]) loading[target] = false;
  }
}

async function loadSupportData() {
  try {
    const [professionalList, slotList] = await Promise.all([
      loadProfessionalOptions(),
      loadScheduleSlots()
    ]);
    professionals.value = professionalList ?? [];
    slots.value = slotList ?? [];
  } catch (error) {
    if (isStaleError(error)) return;
    toasty.errorToasty(
      { title: "Não foi possível carregar os profissionais" },
      error
    );
  }
}

function fetchVisited() {
  hasError.value = false;
  for (const target of ["tabela", "calendario"] as View[]) {
    if (visited[target]) void fetchView(target);
  }
}

function reload() {
  invalidate("appointments");
  fetchVisited();
}

function onRangeChange(range: Range) {
  calendarRange.value = range;
  void fetchView("calendario");
}

watch(professionalIds, fetchVisited, { deep: true });

watch(
  () => [dateRange.value.from, dateRange.value.to],
  ([from, to]) => {
    if (from && to) void fetchView("tabela");
  }
);

const tableRows = computed(() => applyLocalFilters(results.tabela));
const calendarRows = computed(() => applyLocalFilters(results.calendario));

const calendarSlots = computed(() =>
  professionalIds.value.length === 0
    ? slots.value
    : slots.value.filter(slot =>
        professionalIds.value.includes(slot.professionalId ?? "")
      )
);

const truncated = computed(() => truncatedBy[view.value]);

// ------------------------------------------------------------------
// Textos
// ------------------------------------------------------------------

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long" });

/** "entre 14 e 20 de dezembro" / "entre 28 de dezembro e 3 de janeiro" */
function rangeText({ from, to }: Range): string {
  const end = `${to.getDate()} de ${monthFormat.format(to)}`;
  if (toDateKey(from) === toDateKey(to)) return `em ${end}`;
  const sameMonth =
    from.getMonth() === to.getMonth() &&
    from.getFullYear() === to.getFullYear();
  const start = sameMonth
    ? `${from.getDate()}`
    : `${from.getDate()} de ${monthFormat.format(from)}`;
  const year =
    from.getFullYear() !== to.getFullYear() ? ` de ${to.getFullYear()}` : "";
  return `entre ${start} e ${end}${year}`;
}

/**
 * "12 agendamentos entre 14 e 20 de dezembro", só na Tabela: no calendário o
 * período já está no cabeçalho dele, logo abaixo da busca.
 */
const summary = computed(() => {
  const range = tableRange.value;
  if (view.value !== "tabela" || !range) return "";
  return `${plural(tableRows.value.length, "agendamento", "agendamentos")} ${rangeText(range)}`;
});

const subtitle = computed(() =>
  view.value === "tabela"
    ? "Todos os atendimentos da clínica, com filtros por profissional, período e status."
    : "Mês, semana, dia ou lista. Clique num horário vazio para agendar."
);

// ------------------------------------------------------------------
// Ações
// ------------------------------------------------------------------

function afterSave() {
  invalidate("appointments");
  invalidate("scheduleSlots");
  fetchVisited();
  void loadSupportData();
}

type AppointmentModalProps = InstanceType<
  typeof ModalAppointmentEdit
>["$props"];

function openAppointmentModal(props: AppointmentModalProps) {
  $q.dialog({ component: ModalAppointmentEdit, componentProps: props }).onOk(
    afterSave
  );
}

function createAppointment() {
  openAppointmentModal({ title: "Novo agendamento" });
}

function openInviteModal() {
  $q.dialog({
    component: ModalInviteCreate,
    componentProps: { title: "Convite de agendamento" }
  }).onOk(() => invalidate("schedulingInvites"));
}

/** Horário vazio clicado no calendário: 30 min a partir dele. */
function createAt(date: Date) {
  const end = new Date(date.getTime() + 30 * 60000);
  openAppointmentModal({
    title: "Novo agendamento",
    prefill: {
      date: date.toISOString(),
      start_time: date.toISOString(),
      end_time: end.toISOString(),
      ...(professionalIds.value.length === 1
        ? { professional_id: professionalIds.value[0] }
        : {})
    }
  });
}

function createFromSlot(slot: CalendarSlot) {
  openAppointmentModal({
    title: "Novo agendamento",
    prefill: {
      date: String(slot.startTime ?? ""),
      start_time: String(slot.startTime ?? ""),
      end_time: String(slot.endTime ?? ""),
      professional_id: slot.professionalId ?? "",
      schedule_slot_id: slot.id
    }
  });
}

function editAppointment(data: CalendarAppointment) {
  openAppointmentModal({
    appointment_id: data.id,
    title: "Editar agendamento"
  });
}

async function deleteAppointment(data: CalendarAppointment) {
  const confirmed = await confirmDelete("Excluir este agendamento?");
  if (!confirmed) return;

  try {
    await services.appointments.destroy(data.id);
    toasty.successToasty({ title: "Agendamento excluído", msg: "Sucesso" });
    afterSave();
  } catch (err) {
    toasty.errorToasty(
      { title: "Erro ao excluir agendamento", msg: "Erro" },
      err
    );
  }
}

// ------------------------------------------------------------------
// Ciclo de vida
// ------------------------------------------------------------------

/** Troca de clínica: nada do tenant anterior fica na tela. */
function resetForClinic() {
  clearFilters();
  results.tabela = [];
  results.calendario = [];
  professionals.value = [];
  slots.value = [];
  fetchVisited();
  void loadSupportData();
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  unsubscribe = subscribe(resetForClinic);
  void fetchView("tabela");
  void loadSupportData();
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.mk-agenda {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}

.mk-agenda__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.mk-agenda__doctor {
  min-width: 240px;
}

.mk-agenda__dates {
  min-width: 300px;
}

.mk-agenda__summary {
  margin: -4px 0 0;
  font-size: 14px;
  color: var(--mk-graphite);
}

.mk-agenda__notice {
  margin: 0;
  padding: 10px 14px;
  font-size: 13px;
  color: #6e500f;
  background: #f8edd6;
  border-radius: 10px;
}

.mk-agenda__error {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 16px;
  color: var(--mk-tile);

  p {
    margin: 0;
    color: var(--mk-graphite);
  }
}

// Calendário e Semana ocupam a altura restante (AppLayout `fit`); a Tabela
// cresce e a página rola normalmente.
.mk-agenda__panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;

  > * {
    flex: 1;
    min-height: 0;
  }
}

.mk-agenda__sheet {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 20px 24px;
  background: #fff;
  border-radius: 20px 20px 0 0;
}

.mk-agenda__sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: var(--mk-ink);
  }
}

.mk-agenda__sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mk-agenda__sheet-actions {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

@media (max-width: 899.98px) {
  .mk-agenda {
    gap: 12px;
  }

  .mk-agenda__views {
    flex: 1;

    :deep(.q-btn) {
      flex: 1 1 0;
      padding: 0 8px;
    }
  }

  :deep(.mk-page-header__actions) {
    width: 100%;

    > .q-btn {
      flex: 1 1 0;
    }
  }
}
</style>
