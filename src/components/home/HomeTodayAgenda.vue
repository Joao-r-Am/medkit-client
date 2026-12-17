<template>
  <section class="mk-home-card mk-surface" aria-labelledby="home-agenda-title">
    <header class="mk-home-card__head">
      <h2 id="home-agenda-title" class="mk-home-card__title">Agenda de hoje</h2>
      <q-btn
        flat
        dense
        color="primary"
        label="Ver a semana"
        icon-right="sym_o_arrow_forward"
        data-test="home-see-week"
        @click="emit('see-week')"
      />
    </header>

    <div v-if="loading" class="mk-home-agenda__list">
      <q-skeleton v-for="n in 3" :key="n" type="rect" height="56px" />
    </div>

    <div v-else-if="appointments.length === 0" class="mk-home-empty">
      <q-icon name="sym_o_event_available" size="36px" />
      <p>Nenhum atendimento marcado para hoje.</p>
      <q-btn
        v-if="canCreate"
        class="mk-btn-secondary"
        icon="sym_o_add"
        label="Novo agendamento"
        @click="emit('create')"
      />
    </div>

    <ul v-else class="mk-home-agenda__list">
      <li v-for="appointment in appointments" :key="appointment.id">
        <button
          type="button"
          class="mk-home-agenda__item"
          :class="{
            'mk-home-agenda__item--cancelled':
              appointment.status === 'CANCELLED'
          }"
          data-test="home-appointment"
          @click="emit('open', appointment)"
        >
          <span class="mk-home-agenda__time mk-num">
            {{ formatTime(appointment.start_time) }}
          </span>
          <span class="mk-home-agenda__text">
            <strong>{{ appointment.patient?.name ?? "Paciente" }}</strong>
            <span>{{ detail(appointment) }}</span>
          </span>
          <StatusChip :status="appointment.status" />
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import StatusChip from "@/components/ui/StatusChip.vue";
import type { IAppointment } from "@/interfaces/models";
import { serviceLabel } from "@/utils/appointment-utils";
import { formatTime } from "@/utils/date";

defineOptions({ name: "HomeTodayAgenda" });

defineProps<{
  appointments: IAppointment[];
  loading: boolean;
  canCreate: boolean;
}>();

const emit = defineEmits<{
  open: [appointment: IAppointment];
  create: [];
  "see-week": [];
}>();

function detail(appointment: IAppointment): string {
  const service = serviceLabel(appointment);
  return [appointment.professional?.name, service === "-" ? "" : service]
    .filter(Boolean)
    .join(" · ");
}
</script>

<style scoped lang="scss">
@use "./home-card";

.mk-home-agenda__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mk-home-agenda__item {
  width: 100%;
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  min-height: 56px;
  padding: 10px 14px;
  border: 1px solid #f0e8da;
  border-radius: var(--mk-radius-md);
  background: var(--mk-ivory);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover {
    background: var(--mk-sand);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }

  &--cancelled .mk-home-agenda__text strong {
    color: var(--mk-muted);
    text-decoration: line-through;
  }
}

.mk-home-agenda__time {
  font-size: 15px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-home-agenda__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 15px;
    font-weight: 600;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

@media (max-width: 899px) {
  .mk-home-agenda__item {
    grid-template-columns: 48px minmax(0, 1fr);

    :deep(.mk-status-chip) {
      grid-column: 2;
      justify-self: start;
    }
  }
}
</style>
