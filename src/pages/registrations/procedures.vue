<template>
  <AppLayout title="Procedimentos">
    <div class="mk-list-page">
      <PageHeader title="Procedimentos" :subtitle="subtitle">
        <template #actions>
          <SoonFeature>
            <q-btn
              class="mk-btn-secondary"
              icon="sym_o_download"
              label="Exportar"
            />
          </SoonFeature>
          <q-btn
            v-if="canWrite"
            color="primary"
            icon="sym_o_add"
            label="Novo procedimento"
            data-test="create-procedure"
            @click="createProcedure"
          />
        </template>
      </PageHeader>

      <ListToolbar
        v-model:search="search"
        search-placeholder="Nome do procedimento"
        :chips="DURATION_CHIPS"
        :chip="duration"
        chips-label="Duração"
        :clearable="hasFilters"
        @update:chip="value => (duration = value as DurationFilter)"
        @clear="clearFilters"
      />

      <p v-if="truncated" class="mk-notice" data-test="list-truncated">
        Muitos procedimentos: só os 3.000 mais recentes aparecem.
      </p>

      <LoadError
        v-if="hasError"
        message="Não foi possível carregar os procedimentos."
        @retry="fetch"
      />

      <AppTable
        v-else
        class="app-table-frame"
        :loading="loading"
        :rows="visible"
        :columns="columns"
        :no-data-label="
          hasFilters
            ? 'Nenhum procedimento com esses filtros.'
            : 'Nenhum procedimento ainda.'
        "
      >
        <template #cell-name="cellProps">
          <strong class="mk-procedures__name">{{ cellProps.row.name }}</strong>
        </template>

        <template #cell-description="cellProps">
          <span
            class="mk-cell-ellipsis mk-procedures__description"
            :title="String(cellProps.row.description ?? '')"
            >{{ cellProps.row.description || "—" }}</span
          >
        </template>

        <template #cell-duration_minutes="cellProps">
          <span class="mk-num">{{
            formatDuration(cellProps.row.duration_minutes)
          }}</span>
        </template>

        <template #cell-actions="cellProps">
          <RowActions
            v-if="canWrite"
            :item-name="String(cellProps.row.name ?? '')"
            edit-test="edit-procedure"
            @edit="editProcedure(cellProps.row)"
            @remove="deleteProcedure(cellProps.row)"
          />
        </template>
      </AppTable>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useQuasar } from "quasar";
import type { QTableColumn } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import AppTable from "@/components/tables/AppTable.vue";
import ModalProcedureEdit from "@/components/modals/ModalProcedureEdit.vue";
import ListToolbar, { type ToolbarChip } from "@/components/ui/ListToolbar.vue";
import LoadError from "@/components/ui/LoadError.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import RowActions from "@/components/ui/RowActions.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import {
  countLabel,
  removeRegistry,
  useRegistryList
} from "@/composables/useRegistryList";
import services from "@/services";
import type { IProcedure } from "@/interfaces/models";
import { invalidate, loadProcedures } from "@/services/queries";
import { useClinicStore } from "@/stores/clinic";
import { matchesSearch } from "@/utils/text";

defineOptions({ name: "RegistrationsProceduresPage" });

type DurationFilter = "" | "missing";

const DURATION_CHIPS: ToolbarChip[] = [
  { label: "Todos", value: "" },
  { label: "Sem duração definida", value: "missing" }
];

const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn<IProcedure>[] = [
  { name: "name", label: "Procedimento", field: "name", align: "left" },
  {
    name: "description",
    label: "Descrição",
    field: "description",
    align: "left"
  },
  {
    name: "duration_minutes",
    label: "Duração",
    field: "duration_minutes",
    align: "left",
    ...NOWRAP
  },
  { name: "actions", label: "Ações", field: "id", align: "right" }
];

const $q = useQuasar();
const clinicStore = useClinicStore();
const canWrite = computed(() => clinicStore.can("procedures.write"));

const { items, truncated, loading, hasError, fetch } =
  useRegistryList(loadProcedures);

const search = ref("");
const duration = ref<DurationFilter>("");

function durationOf(row: IProcedure): number {
  const value = Number(row.duration_minutes ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function formatDuration(value: unknown): string {
  const minutes = Number(value ?? 0);
  return Number.isFinite(minutes) && minutes > 0 ? `${minutes} min` : "—";
}

const hasFilters = computed(() => search.value !== "" || duration.value !== "");

function clearFilters() {
  search.value = "";
  duration.value = "";
}

const visible = computed(() =>
  items.value.filter(item => {
    if (duration.value === "missing" && durationOf(item) > 0) return false;
    return matchesSearch(search.value, [item.name, item.description]);
  })
);

const subtitle = computed(() => {
  if (loading.value || hasError.value) return "";
  return countLabel(items.value.length, "cadastrado", "cadastrados");
});

type ModalProps = { title: string; procedure_id?: string };

function openModal(props: ModalProps) {
  $q.dialog({
    component: ModalProcedureEdit,
    componentProps: props
  }).onOk(() => {
    invalidate("registrations:procedures");
    void fetch();
  });
}

function createProcedure() {
  openModal({ title: "Novo procedimento" });
}

function editProcedure(row: IProcedure) {
  openModal({ title: "Editar procedimento", procedure_id: row.id });
}

async function deleteProcedure(row: IProcedure) {
  const removed = await removeRegistry({
    question: `Excluir o procedimento "${row.name}"?`,
    destroy: () => services.procedures.destroy(row.id),
    success: "Procedimento excluído com sucesso!",
    failure: "Erro ao excluir procedimento",
    cacheKey: "registrations:procedures"
  });
  if (removed) void fetch();
}
</script>

<style scoped lang="scss">
.mk-procedures__name {
  font-weight: 600;
  color: var(--mk-ink);
}

.mk-procedures__description {
  color: var(--mk-graphite);
}
</style>
