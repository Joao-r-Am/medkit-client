<template>
  <AppTable
    :rows="appointments"
    :columns="columns"
    :loading="loading"
    no-data-label="Nenhum agendamento com esses filtros."
  >
    <template #cell-patient="cellProps">
      <span class="mk-appointment-patient">
        <AvatarInitials :name="patientName(cellProps.row)" :size="36" />
        <span class="mk-appointment-patient__text">
          <strong>{{ patientName(cellProps.row) }}</strong>
          <span v-if="cellProps.row.patient?.phone" class="mk-num">
            {{ formatPhone(cellProps.row.patient.phone) }}
          </span>
        </span>
      </span>
    </template>

    <template #cell-when="cellProps">
      <span class="mk-appointment-when mk-num">
        <span>{{ formatDate(cellProps.row.startTime) }}</span>
        <span class="mk-appointment-when__time">
          {{ timeRange(cellProps.row) }}
        </span>
      </span>
    </template>

    <template #cell-service="cellProps">
      {{ serviceLabel(cellProps.row) }}
    </template>

    <template #cell-status="cellProps">
      <StatusChip :status="String(cellProps.row.status ?? '')" />
    </template>

    <template #cell-actions="cellProps">
      <RowActions
        :item-name="patientName(cellProps.row)"
        :can-edit="canWrite"
        :can-remove="canWrite"
        edit-test="edit-appointment"
        remove-test="remove-appointment"
        @edit="emit('edit', cellProps.row)"
        @remove="emit('remove', cellProps.row)"
      />
    </template>
  </AppTable>
</template>

<script setup lang="ts">
import type { QTableColumn } from "quasar";
import AppTable from "@/components/tables/AppTable.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import RowActions from "@/components/ui/RowActions.vue";
import StatusChip from "@/components/ui/StatusChip.vue";
import { serviceLabel } from "@/utils/appointment-utils";
import { formatDate, formatTime } from "@/utils/date";
import { formatPhone } from "@/utils/format";

defineOptions({ name: "AppointmentsTable" });

type Row = {
  patient?: { name?: string; phone?: string } | null;
  startTime?: string | Date;
  endTime?: string | Date;
  [key: string]: unknown;
};

withDefaults(
  defineProps<{
    appointments: Record<string, unknown>[];
    /** Mostra o skeleton no lugar da tabela enquanto a aba carrega. */
    loading?: boolean;
    /** Editar/excluir só para quem tem `appointments.write`. */
    canWrite?: boolean;
  }>(),
  { loading: false, canWrite: true }
);

const emit = defineEmits<{
  edit: [appointment: Record<string, unknown>];
  remove: [appointment: Record<string, unknown>];
}>();

const NOWRAP = {
  classes: "app-table__nowrap",
  headerClasses: "app-table__nowrap"
};

const columns: QTableColumn[] = [
  { name: "patient", label: "Paciente", field: "patient", align: "left" },
  {
    name: "professional",
    label: "Profissional",
    field: row => row.professional?.name ?? "-",
    align: "left"
  },
  {
    name: "when",
    label: "Quando",
    field: "startTime",
    align: "left",
    ...NOWRAP
  },
  {
    name: "service",
    label: "Exame / procedimento",
    field: "service",
    align: "left"
  },
  {
    name: "status",
    label: "Status",
    field: "status",
    align: "left",
    ...NOWRAP
  },
  { name: "actions", label: "Ações", field: "actions", align: "right" }
];

function patientName(row: Row): string {
  return row.patient?.name ?? "Paciente";
}

function timeRange(row: Row): string {
  const start = formatTime(row.startTime);
  return row.endTime ? `${start} – ${formatTime(row.endTime)}` : start;
}
</script>

<style scoped lang="scss">
.mk-appointment-patient {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.mk-appointment-patient__text {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-weight: 600;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

.mk-appointment-when {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mk-appointment-when__time {
  font-size: 13px;
  color: var(--mk-muted);
}
</style>
