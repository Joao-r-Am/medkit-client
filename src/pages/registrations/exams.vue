<template>
  <AppLayout title="Exames">
    <div class="mk-list-page">
      <PageHeader title="Exames" :subtitle="subtitle">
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
            label="Novo exame"
            data-test="create-exam"
            @click="createExam"
          />
        </template>
      </PageHeader>

      <ListToolbar
        :search="query.search"
        search-placeholder="Código TUSS ou nome do exame"
        :debounce="400"
        :clearable="query.search !== ''"
        @update:search="setSearch"
        @clear="setSearch('')"
      />

      <p v-if="!canWrite" class="mk-notice" data-test="exams-readonly">
        O catálogo de exames é a base TUSS, mantida pela plataforma. Abra um
        exame para ver o preparo e os detalhes.
      </p>

      <p v-if="searchCapped" class="mk-notice" data-test="exams-search-capped">
        Mostrando os {{ EXAM_SEARCH_LIMIT }} primeiros resultados. Refine a
        busca para achar o exame.
      </p>

      <LoadError
        v-if="hasError"
        message="Não foi possível carregar os exames."
        @retry="fetchExams"
      />

      <AppTable
        v-else
        class="app-table-frame"
        :loading="loading"
        :rows="rows"
        :columns="columns"
        :total="total ?? undefined"
        :no-data-label="
          query.search ? 'Nenhum exame com essa busca.' : 'Nenhum exame ainda.'
        "
        @request="onRequest"
      >
        <template #cell-code="cellProps">
          <span class="mk-num">{{ cellProps.row.code || "—" }}</span>
        </template>

        <template #cell-name="cellProps">
          <strong class="mk-exams__name">{{ cellProps.row.name }}</strong>
        </template>

        <template #cell-actions="cellProps">
          <RowActions
            v-if="canWrite"
            :item-name="String(cellProps.row.name ?? '')"
            edit-test="edit-exam"
            @edit="editExam(cellProps.row)"
            @remove="deleteExam(cellProps.row)"
          />
          <q-btn
            v-else
            class="mk-icon-btn"
            icon="sym_o_visibility"
            :aria-label="`Ver ${String(cellProps.row.name ?? 'exame')}`"
            data-test="view-exam"
            @click="viewExam(cellProps.row)"
          >
            <q-tooltip>Ver detalhes</q-tooltip>
          </q-btn>
        </template>
      </AppTable>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from "vue";
import { useQuasar } from "quasar";
import type { QTableColumn } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import AppTable from "@/components/tables/AppTable.vue";
import ModalExamEdit from "@/components/modals/ModalExamEdit.vue";
import ListToolbar from "@/components/ui/ListToolbar.vue";
import LoadError from "@/components/ui/LoadError.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import RowActions from "@/components/ui/RowActions.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import { countLabel, removeRegistry } from "@/composables/useRegistryList";
import services from "@/services";
import type { IExam } from "@/interfaces/models";
import { subscribe } from "@/services/clinic-lifecycle";
import {
  EXAM_SEARCH_LIMIT,
  defaultExamsQuery,
  invalidate,
  isStaleError,
  loadExamsPage
} from "@/services/queries";
import { useUserStore } from "@/stores/user";
import { isPlatformRoot } from "@/utils/roles";

defineOptions({ name: "RegistrationsExamsPage" });

const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn<IExam>[] = [
  { name: "code", label: "Código", field: "code", align: "left", ...NOWRAP },
  { name: "name", label: "Exame", field: "name", align: "left" },
  {
    name: "type",
    label: "Tipo",
    field: row => row.type || "—",
    align: "left",
    ...NOWRAP
  },
  {
    name: "specialty",
    label: "Especialidade",
    field: row => row.specialty || "—",
    align: "left"
  },
  { name: "actions", label: "Ações", field: "id", align: "right" }
];

const $q = useQuasar();
const userStore = useUserStore();

/** A API só aceita criar/editar/excluir exames do usuário root (catálogo global). */
const canWrite = computed(() => isPlatformRoot(userStore.state.currentUser));

const query = reactive(defaultExamsQuery());
const rows = ref<IExam[]>([]);
/** null na busca: o `/selects` não devolve total, a tabela pagina localmente. */
const total = ref<number | null>(null);
const loading = ref(true);
const hasError = ref(false);
let requestSeq = 0;

const searchCapped = computed(
  () => total.value === null && rows.value.length >= EXAM_SEARCH_LIMIT
);

const subtitle = computed(() => {
  if (loading.value || hasError.value) return "";
  if (total.value === null) {
    return countLabel(rows.value.length, "resultado", "resultados");
  }
  return `${countLabel(total.value, "exame", "exames")} no catálogo · base TUSS`;
});

async function fetchExams() {
  const seq = ++requestSeq;
  loading.value = true;
  hasError.value = false;
  try {
    const page = await loadExamsPage({ ...query });
    if (seq !== requestSeq) return;
    rows.value = page.items;
    total.value = page.total;
  } catch (error) {
    if (seq !== requestSeq || isStaleError(error)) return;
    hasError.value = true;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

function setSearch(value: string) {
  const next = value.trim();
  if (next === query.search) return;
  query.search = next;
  query.page = 1;
  void fetchExams();
}

function onRequest(request: { page: number; rowsPerPage: number }) {
  const changed =
    request.page !== query.page || request.rowsPerPage !== query.limit;
  query.page = request.page;
  query.limit = request.rowsPerPage;
  // Na busca a paginação é local: nada a pedir ao servidor.
  if (changed && !query.search) void fetchExams();
}

function refresh() {
  invalidate("registrations:exams");
  void fetchExams();
}

type ModalProps = { title: string; exam_id?: string; readonly?: boolean };

function openModal(props: ModalProps) {
  $q.dialog({ component: ModalExamEdit, componentProps: props }).onOk(refresh);
}

function createExam() {
  openModal({ title: "Novo exame" });
}

function editExam(row: IExam) {
  openModal({ title: "Editar exame", exam_id: row.id });
}

function viewExam(row: IExam) {
  openModal({
    title: row.name || "Exame",
    exam_id: row.id,
    readonly: true
  });
}

async function deleteExam(row: IExam) {
  const removed = await removeRegistry({
    question: `Excluir o exame "${row.name}"?`,
    destroy: () => services.exams.destroy(row.id),
    success: "Exame excluído com sucesso!",
    failure: "Erro ao excluir exame",
    cacheKey: "registrations:exams"
  });
  if (removed) void fetchExams();
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  unsubscribe = subscribe(() => {
    Object.assign(query, defaultExamsQuery());
    void fetchExams();
  });
  void fetchExams();
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.mk-exams__name {
  font-weight: 600;
  color: var(--mk-ink);
}
</style>
