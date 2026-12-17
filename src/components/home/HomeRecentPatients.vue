<template>
  <section
    class="mk-home-card mk-surface"
    aria-labelledby="home-patients-title"
  >
    <header class="mk-home-card__head">
      <h2 id="home-patients-title" class="mk-home-card__title">
        Últimos pacientes
      </h2>
      <q-btn
        flat
        dense
        color="primary"
        label="Ver todos"
        icon-right="sym_o_arrow_forward"
        data-test="home-see-patients"
        @click="emit('see-all')"
      />
    </header>

    <div v-if="loading" class="mk-home-patients">
      <q-skeleton v-for="n in 3" :key="n" type="rect" height="48px" />
    </div>

    <div v-else-if="patients.length === 0" class="mk-home-empty">
      <q-icon name="sym_o_group_add" size="36px" />
      <p>Nenhum paciente cadastrado ainda.</p>
    </div>

    <ul v-else class="mk-home-patients">
      <li v-for="patient in patients" :key="patient.id">
        <button
          type="button"
          class="mk-home-patients__item"
          data-test="home-patient"
          @click="emit('open', patient)"
        >
          <AvatarInitials :name="patient.name" :size="38" />
          <span class="mk-home-patients__text">
            <strong>{{ patient.name }}</strong>
            <span class="mk-num">{{
              formatPhone(patient.phone) || patient.email || "Sem contato"
            }}</span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import type { IPatient } from "@/interfaces/models";
import { formatPhone } from "@/utils/format";

defineOptions({ name: "HomeRecentPatients" });

defineProps<{ patients: IPatient[]; loading: boolean }>();

const emit = defineEmits<{ open: [patient: IPatient]; "see-all": [] }>();
</script>

<style scoped lang="scss">
@use "./home-card";

.mk-home-patients {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-home-patients__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--mk-radius-sm);
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--mk-sand);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }
}

.mk-home-patients__text {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    font-size: 14px;
    font-weight: 600;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}
</style>
