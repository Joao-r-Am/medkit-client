<template>
  <AppLayout title="Exames">
    <RegistrationsList
      ref="registrationsList"
      title="Exames"
      icon="fa-solid fa-microscope"
      :columns="columns"
      empty-message="Nenhum exame cadastrado."
      :fetch-data="loadExams"
    >
      <template #header-actions>
        <q-btn
          unelevated
          no-caps
          icon="fa-solid fa-plus"
          label="Novo Exame"
          class="app-btn-primary"
          data-test="create-exam"
          @click="createExam()"
        />
      </template>

      <!-- Tags numa linha só (altura igual às outras tabelas): até 2 visíveis
           e "+N" com o restante no tooltip. -->
      <template #cell-tags="cellProps">
        <span
          v-if="tagsOf(cellProps.row).length"
          class="exam-tags"
          data-test="exam-tags"
        >
          <span
            v-for="tag in tagsOf(cellProps.row).slice(0, VISIBLE_TAGS)"
            :key="tag"
            class="exam-tags__tag"
            >{{ tag }}</span
          >
          <span
            v-if="tagsOf(cellProps.row).length > VISIBLE_TAGS"
            class="exam-tags__tag exam-tags__tag--more"
            :aria-label="`Mais tags: ${tagsOf(cellProps.row).slice(VISIBLE_TAGS).join(', ')}`"
          >
            +{{ tagsOf(cellProps.row).length - VISIBLE_TAGS }}
            <q-tooltip>
              {{ tagsOf(cellProps.row).slice(VISIBLE_TAGS).join(", ") }}
            </q-tooltip>
          </span>
        </span>
        <template v-else>-</template>
      </template>

      <template #cell-actions="cellProps">
        <RowActions
          :item-name="String(cellProps.row.name ?? '')"
          edit-test="edit-exam"
          @edit="editExam(cellProps.row)"
          @remove="deleteExam(cellProps.row)"
        />
      </template>
    </RegistrationsList>
  </AppLayout>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import type { QTableColumn } from "quasar";
import AppLayout from "@/components/layout/AppLayout.vue";
import RegistrationsList from "@/components/registrations/RegistrationsList.vue";
import ModalExamEdit from "@/components/modals/ModalExamEdit.vue";
import { confirmDelete } from "@/utils/confirm";
import services from "@/services";
import { invalidate, loadExams } from "@/services/queries";
import toasty from "@/utils/toast";
import RowActions from "@/components/ui/RowActions.vue";

defineOptions({ name: "RegistrationsExamsPage" });

const $q = useQuasar();

const registrationsList = ref<InstanceType<typeof RegistrationsList> | null>(
  null
);

const VISIBLE_TAGS = 2;

function tagsOf(row: { tags?: unknown }): string[] {
  return Array.isArray(row.tags) ? row.tags.map(String) : [];
}

/** Colunas curtas que não devem quebrar linha (ver AppTable). */
const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn[] = [
  {
    name: "code",
    label: "Código",
    field: row => row.code ?? "-",
    align: "left",
    ...NOWRAP
  },
  { name: "name", label: "Nome", field: "name", align: "left" },
  {
    name: "type",
    label: "Tipo",
    field: row => row.type ?? "-",
    align: "left",
    ...NOWRAP
  },
  {
    name: "specialty",
    label: "Especialidade",
    field: row => row.specialty ?? "-",
    align: "left"
  },
  {
    name: "duration_minutes",
    label: "Duração (min)",
    field: row => row.duration_minutes ?? "-",
    align: "left",
    ...NOWRAP
  },
  { name: "tags", label: "Tags", field: "tags", align: "left", ...NOWRAP },
  { name: "actions", label: "", field: "actions", align: "right" }
];

function refresh() {
  invalidate("registrations:exams");
  void registrationsList.value?.reload();
}

function openModal(props: Record<string, unknown>) {
  $q.dialog({
    component: ModalExamEdit,
    componentProps: props
  }).onOk(refresh);
}

function createExam() {
  openModal({ title: "Novo Exame" });
}

function editExam(data: Record<string, unknown>) {
  openModal({ title: "Editar Exame", exam_id: data.id as string });
}

async function deleteExam(data: Record<string, unknown>) {
  const confirmed = await confirmDelete(
    `Excluir o exame "${String(data.name ?? "")}"?`
  );
  if (!confirmed) return;

  try {
    await services.exams.destroy(String(data.id));
    toasty.successToasty({
      title: "Exame excluído com sucesso!",
      msg: "Sucesso"
    });
    refresh();
  } catch (err) {
    toasty.errorToasty({ title: "Erro ao excluir exame", msg: "Erro" }, err);
  }
}
</script>

<style scoped lang="scss">
.exam-tags {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.exam-tags__tag {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: #f1e9da;
  color: #4a3b33;
  font-size: 12px;
  font-weight: 600;

  &--more {
    background: transparent;
    border: 1px solid var(--mk-line);
    color: var(--mk-muted);
    cursor: default;
  }
}
</style>
