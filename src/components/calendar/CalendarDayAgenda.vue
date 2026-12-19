<template>
  <!--
    Conteúdo da "Agenda do dia": mesma view no desktop (painel lateral) e no
    celular (folha de baixo) — só o container (aside vs q-dialog) muda.
    `closable` habilita o ✕ da folha.
  -->
  <div class="day-agenda">
    <div class="day-agenda__header">
      <div class="day-agenda__heading">
        <p class="mk-eyebrow">Agenda do dia</p>
        <h3 class="day-agenda__date mk-num">{{ dateLabel }}</h3>
        <p class="day-agenda__count">{{ countLabel }}</p>
      </div>
      <q-btn
        v-if="closable"
        flat
        round
        class="mk-icon-btn"
        icon="sym_o_close"
        aria-label="Fechar agenda do dia"
        data-test="close-day-agenda"
        @click="emit('close')"
      />
    </div>

    <div class="day-agenda__scroll">
      <p
        v-if="appointments.length === 0 && freeSlots.length === 0"
        class="day-agenda__empty"
      >
        Nenhum agendamento neste dia.
      </p>

      <ul v-if="appointments.length" class="day-agenda__list">
        <li
          v-for="appointment in appointments"
          :key="appointment.id"
          class="day-agenda__item"
          :class="{ 'day-agenda__item--cancelled': isCancelled(appointment) }"
        >
          <span class="day-agenda__time mk-num">
            {{ formatTime(appointment.startTime) }}
            <small v-if="appointment.endTime">
              {{ formatTime(appointment.endTime) }}
            </small>
          </span>
          <button
            type="button"
            class="day-agenda__body"
            :aria-label="`Abrir agendamento de ${patientName(appointment)}`"
            @click="emit('edit', appointment)"
          >
            <strong>{{ patientName(appointment) }}</strong>
            <span class="day-agenda__meta">
              <span
                class="day-agenda__dot"
                :style="{ backgroundColor: chipColor(appointment) }"
              ></span>
              <span class="ellipsis">{{ metaLine(appointment) }}</span>
            </span>
            <StatusChip :status="appointment.status ?? ''" />
          </button>
          <RowActions
            v-if="canWrite"
            :item-name="patientName(appointment)"
            @edit="emit('edit', appointment)"
            @remove="emit('remove', appointment)"
          />
        </li>
      </ul>

      <div v-if="freeSlots.length > 0" class="day-agenda__slots">
        <p class="mk-eyebrow">Horários livres</p>
        <div
          v-for="group in freeSlots"
          :key="group.id"
          class="day-agenda__group"
        >
          <p class="day-agenda__group-name">{{ group.name }}</p>
          <div class="day-agenda__slot-list">
            <button
              v-for="slot in group.slots"
              :key="slot.id"
              type="button"
              class="mk-chip mk-num"
              :disabled="!canWrite"
              :title="`Novo agendamento com ${group.name}`"
              data-test="free-slot"
              @click="emit('createFromSlot', slot)"
            >
              {{ formatTime(slot.startTime) }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <q-btn
      v-if="canWrite"
      class="mk-btn-secondary day-agenda__add"
      icon="sym_o_add"
      label="Adicionar neste dia"
      data-test="create-for-day"
      @click="emit('createForDate', date)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { professionalColor, serviceLabel } from "@/utils/appointment-utils";
import RowActions from "@/components/ui/RowActions.vue";
import StatusChip from "@/components/ui/StatusChip.vue";
import { formatTime } from "@/utils/date";
import { plural } from "@/utils/format";
import type {
  CalendarAppointment,
  CalendarSlot,
  DayFreeSlotGroup
} from "./calendar.types";

defineOptions({ name: "CalendarDayAgenda" });

const props = withDefaults(
  defineProps<{
    // Dia exibido; agendamentos e horários livres já vêm filtrados do pai.
    date: Date;
    appointments?: CalendarAppointment[];
    freeSlots?: DayFreeSlotGroup[];
    // true = dentro da folha do celular (mostra o botão fechar)
    closable?: boolean;
    /** Criar/editar/excluir só com `appointments.write`. */
    canWrite?: boolean;
  }>(),
  {
    appointments: () => [],
    freeSlots: () => [],
    closable: false,
    canWrite: true
  }
);

const emit = defineEmits<{
  edit: [appointment: CalendarAppointment];
  remove: [appointment: CalendarAppointment];
  createForDate: [date: Date];
  createFromSlot: [slot: CalendarSlot];
  close: [];
}>();

const weekdayFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
});

/** "Segunda, 14/12/2026" */
const dateLabel = computed(() => {
  const weekday = weekdayFormat.format(props.date).split("-")[0] ?? "";
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dateFormat.format(props.date)}`;
});

const countLabel = computed(() =>
  plural(props.appointments.length, "agendamento", "agendamentos")
);

function patientName(appointment: CalendarAppointment): string {
  return appointment.patient?.name ?? "Paciente";
}

function metaLine(appointment: CalendarAppointment): string {
  return [appointment.professional?.name, serviceLabel(appointment)]
    .filter(part => part && part !== "-")
    .join(" · ");
}

function isCancelled(appointment: CalendarAppointment): boolean {
  return String(appointment.status ?? "").toUpperCase() === "CANCELLED";
}

function chipColor(appointment: CalendarAppointment): string {
  return professionalColor(appointment.professional?.id);
}
</script>

<style scoped lang="scss">
// O container (aside ou folha) cuida da moldura; aqui é só o conteúdo.
.day-agenda {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}

.day-agenda__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.day-agenda__heading p {
  margin: 0;
}

.day-agenda__date {
  margin: 4px 0 2px;
  font-size: 17px;
  font-weight: 700;
  color: var(--mk-ink);
}

.day-agenda__count {
  font-size: 13px;
  color: var(--mk-muted);
}

.day-agenda__scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.day-agenda__empty {
  margin: 0;
  padding: 24px 12px;
  font-size: 14px;
  color: var(--mk-muted);
  text-align: center;
  background: var(--mk-ivory);
  border-radius: 14px;
}

.day-agenda__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.day-agenda__item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--mk-line);

  &:first-child {
    border-top: none;
    padding-top: 0;
  }

  &--cancelled strong {
    color: var(--mk-muted);
    text-decoration: line-through;
  }
}

.day-agenda__time {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 48px;
  font-size: 14px;
  font-weight: 700;
  color: var(--mk-ink);

  small {
    font-size: 12px;
    font-weight: 500;
    color: var(--mk-muted);
  }
}

.day-agenda__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  padding: 0;
  font: inherit;
  text-align: left;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;

  strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--mk-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
    border-radius: 6px;
  }
}

.day-agenda__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-size: 13px;
  color: var(--mk-graphite);
}

.day-agenda__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.day-agenda__slots {
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--mk-line);

  .mk-eyebrow {
    margin: 0 0 8px;
  }
}

.day-agenda__group + .day-agenda__group {
  margin-top: 10px;
}

.day-agenda__group-name {
  margin: 0 0 6px;
  font-size: 13px;
  color: var(--mk-graphite);
}

.day-agenda__slot-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.day-agenda__add {
  width: 100%;
}
</style>
