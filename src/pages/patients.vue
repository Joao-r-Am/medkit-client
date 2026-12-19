<template>
  <AppLayout title="Pacientes">
    <div class="mk-list-page">
      <PageHeader title="Pacientes" :subtitle="subtitle">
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
            label="Novo paciente"
            data-test="create-patient"
            @click="createPatient"
          />
        </template>
      </PageHeader>

      <ListToolbar
        v-model:search="search"
        search-placeholder="Nome, CPF, e-mail ou telefone"
        :chips="SORT_CHIPS"
        :chip="sort"
        chips-label="Ordenar por"
        :clearable="search !== ''"
        @update:chip="value => (sort = value as SortKey)"
        @clear="search = ''"
      />

      <p v-if="truncated" class="mk-notice" data-test="list-truncated">
        Muitos pacientes: só os 3.000 mais recentes aparecem. Use a busca para
        achar os demais.
      </p>

      <LoadError
        v-if="hasError"
        message="Não foi possível carregar os pacientes."
        @retry="fetch"
      />

      <AppTable
        v-else
        class="app-table-frame"
        :loading="loading"
        :rows="visible"
        :columns="columns"
        :no-data-label="
          search ? 'Nenhum paciente com essa busca.' : 'Nenhum paciente ainda.'
        "
      >
        <template #cell-name="cellProps">
          <IdentityCell
            :name="String(cellProps.row.name ?? '')"
            :detail="String(cellProps.row.email ?? '')"
          />
        </template>

        <template #cell-phone="cellProps">
          <span class="mk-num">{{
            formatPhone(cellProps.row.phone) || "—"
          }}</span>
        </template>

        <template #cell-document="cellProps">
          <span class="mk-num">{{
            cellProps.row.document
              ? formatDocument(String(cellProps.row.document))
              : "—"
          }}</span>
        </template>

        <template #cell-birth_date="cellProps">
          <span class="mk-num">{{
            cellProps.row.birth_date
              ? formatDateOnly(cellProps.row.birth_date)
              : "—"
          }}</span>
        </template>

        <template #cell-actions="cellProps">
          <RowActions
            v-if="canWrite"
            :item-name="String(cellProps.row.name ?? '')"
            edit-test="edit-patient"
            @edit="editPatient(cellProps.row)"
            @remove="deletePatient(cellProps.row)"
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
import ModalUserEdit from "@/components/modals/ModalUserEdit.vue";
import IdentityCell from "@/components/ui/IdentityCell.vue";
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
import type { IPatient } from "@/interfaces/models";
import { invalidate, loadPatients } from "@/services/queries";
import { useClinicStore } from "@/stores/clinic";
import { formatDateOnly, getWeekRange } from "@/utils/date";
import { formatPhone } from "@/utils/format";
import { matchesSearch } from "@/utils/text";
import { formatDocument } from "@/utils/validators";

defineOptions({ name: "PatientsPage" });

type SortKey = "recent" | "name";

const SORT_CHIPS: ToolbarChip[] = [
  { label: "Mais recentes", value: "recent" },
  { label: "Nome (A–Z)", value: "name" }
];

const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn<IPatient>[] = [
  { name: "name", label: "Paciente", field: "name", align: "left" },
  {
    name: "phone",
    label: "Telefone",
    field: "phone",
    align: "left",
    ...NOWRAP
  },
  {
    name: "document",
    label: "CPF",
    field: "document",
    align: "left",
    ...NOWRAP
  },
  {
    name: "birth_date",
    label: "Nascimento",
    field: "birth_date",
    align: "left",
    ...NOWRAP
  },
  { name: "actions", label: "Ações", field: "id", align: "right" }
];

const $q = useQuasar();
const clinicStore = useClinicStore();
const canWrite = computed(() => clinicStore.can("patients.write"));

const { items, truncated, loading, hasError, fetch } =
  useRegistryList(loadPatients);

const search = ref("");
const sort = ref<SortKey>("recent");

const newThisWeek = computed(() => {
  const { from } = getWeekRange();
  return items.value.filter(item => {
    const created = item.created_at ? new Date(item.created_at) : null;
    return created !== null && created.getTime() >= from.getTime();
  }).length;
});

const subtitle = computed(() => {
  if (loading.value || hasError.value) return "";
  const total = countLabel(items.value.length, "cadastrado", "cadastrados");
  if (newThisWeek.value === 0) return total;
  return `${total} · ${countLabel(newThisWeek.value, "novo", "novos")} nesta semana`;
});

const visible = computed(() => {
  const filtered = items.value.filter(item =>
    matchesSearch(search.value, [
      item.name,
      item.document,
      item.email,
      item.phone
    ])
  );
  if (sort.value === "name") {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }
  // A API já devolve do mais recente para o mais antigo.
  return filtered;
});

type ModalProps = { title: string; patient_id?: string };

function openModal(props: ModalProps) {
  $q.dialog({ component: ModalUserEdit, componentProps: props }).onOk(() => {
    invalidate("patients");
    void fetch();
  });
}

function createPatient() {
  openModal({ title: "Novo paciente" });
}

function editPatient(row: IPatient) {
  openModal({ title: "Editar paciente", patient_id: row.id });
}

async function deletePatient(row: IPatient) {
  const removed = await removeRegistry({
    question: `Excluir o paciente "${row.name}"?`,
    destroy: () => services.patients.destroy(row.id),
    success: "Paciente excluído com sucesso!",
    failure: "Erro ao excluir paciente",
    cacheKey: "patients"
  });
  if (removed) void fetch();
}
</script>
