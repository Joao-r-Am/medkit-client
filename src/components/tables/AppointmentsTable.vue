<template>
  <div class="flex column app-table-frame appointments-table">
    <AppTable
      ref="tableRef"
      :rows="appointments"
      :columns="columns"
      :loading="loading"
    >
      <template #cell-patient="cellProps">
        <p class="app-cell__primary">
          {{ cellProps.row.patient?.name ?? "-" }}
        </p>
        <p class="app-cell__secondary">
          {{ cellProps.row.patient?.phone ?? "" }}
        </p>
      </template>

      <template #cell-startTime="cellProps">
        {{ formatDate(cellProps.row.startTime) }}
      </template>

      <template #cell-time="cellProps">
        {{ formatTime(cellProps.row.startTime)
        }}{{
          cellProps.row.endTime ? ` – ${formatTime(cellProps.row.endTime)}` : ""
        }}
      </template>

      <template #cell-service="cellProps">
        {{ serviceLabel(cellProps.row) }}
      </template>

      <template #cell-status="cellProps">
        <StatusChip :status="cellProps.row.status" />
      </template>

      <template #cell-actions="cellProps">
        <q-btn
          flat
          round
          dense
          size="sm"
          icon="fa-regular fa-pen-to-square"
          class="text-grey-6 app-action"
          title="Editar"
          @click="emit('edit', cellProps.row)"
        />
        <q-btn
          flat
          round
          dense
          size="sm"
          icon="fa-regular fa-trash-can"
          class="text-grey-6 app-action app-action--danger"
          title="Excluir"
          @click="emit('remove', cellProps.row)"
        />
      </template>
    </AppTable>

    <!-- <p v-if="!loading" class="text-caption text-grey-5 q-mt-sm">
      Exibindo {{ shownRangeLabel }}
    </p> -->
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { QTableColumn } from "quasar";
import AppTable from "@/components/tables/AppTable.vue";
import { serviceLabel } from "@/utils/appointment-utils";
import StatusChip from "@/components/ui/StatusChip.vue";
import { formatDate, formatTime } from "@/utils/date";

defineOptions({ name: "AppointmentsTable" });

const props = withDefaults(
  defineProps<{
    appointments: Record<string, unknown>[];
    /** Mostra o skeleton no lugar da tabela enquanto a aba carrega. */
    loading?: boolean;
  }>(),
  { loading: false }
);

const emit = defineEmits<{
  edit: [appointment: Record<string, unknown>];
  remove: [appointment: Record<string, unknown>];
}>();

const tableRef = ref<InstanceType<typeof AppTable> | null>(null);

const columns: QTableColumn[] = [
  { name: "patient", label: "Paciente", field: "patient", align: "left" },
  {
    name: "professional",
    label: "Profissional",
    field: row => row.professional?.name ?? "-",
    align: "left"
  },
  { name: "startTime", label: "Data", field: "startTime", align: "left" },
  { name: "time", label: "Horário", field: "time", align: "left" },
  {
    name: "service",
    label: "Exame / Procedimento",
    field: "service",
    align: "left"
  },
  { name: "status", label: "Status", field: "status", align: "left" },
  { name: "actions", label: "", field: "actions", align: "right" }
];

const shownRangeLabel = computed(() => {
  const total = props.appointments.length;
  if (total === 0) return "0 agendamentos";

  const pagination = tableRef.value?.pagination;
  const rowsPerPage = pagination?.rowsPerPage ?? 10;
  const page = pagination?.page ?? 1;

  const first = (page - 1) * rowsPerPage;
  const to = Math.min(first + rowsPerPage, total);
  return `${first + 1}–${to} de ${total}`;
});
</script>

<style scoped lang="scss">
// Altura mínima para telas desktop baixas: abaixo dela o painel da aba
// (overflow-y) permite descer até o paginador em vez de espremer as linhas.
.appointments-table {
  min-height: 480px;
}

.app-cell__primary {
  margin: 0;
  font-weight: 500;
  color: #1f2937;
}

.app-cell__secondary {
  margin: 0;
  font-size: 0.75rem;
  color: #9ca3af;
}

.app-action:hover {
  color: var(--app-green) !important;

  &--danger:hover,
  &.app-action--danger:hover {
    color: #dc2626 !important;
  }
}
</style>
