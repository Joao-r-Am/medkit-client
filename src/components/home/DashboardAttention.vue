<template>
  <section class="mk-dash-attention" aria-labelledby="dash-attention-title">
    <h2 id="dash-attention-title">Precisa da sua atenção</h2>

    <div v-if="loading" class="mk-dash-attention__list">
      <q-skeleton v-for="n in 2" :key="n" type="text" dark />
    </div>
    <p v-else-if="items.length === 0" class="mk-dash-attention__empty">
      Nada pendente por aqui. A agenda está em dia.
    </p>
    <ul v-else class="mk-dash-attention__list">
      <li
        v-for="item in items"
        :key="item.key"
        :data-test="`dash-attention-${item.key}`"
      >
        <span
          class="mk-dash-attention__dot"
          :class="`mk-dash-attention__dot--${item.tone}`"
          aria-hidden="true"
        />
        {{ item.text }}
      </li>
    </ul>

    <q-btn
      v-if="canSeeAppointments"
      unelevated
      no-caps
      class="mk-dash-attention__action"
      label="Ver agendamentos"
      data-test="dash-attention-action"
      @click="emit('see-appointments')"
    />
  </section>
</template>

<script setup lang="ts">
import type { AttentionItem } from "@/composables/useDashboard";

defineOptions({ name: "DashboardAttention" });

defineProps<{
  items: AttentionItem[];
  loading: boolean;
  canSeeAppointments: boolean;
}>();

const emit = defineEmits<{ "see-appointments": [] }>();
</script>

<style scoped lang="scss">
.mk-dash-attention {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px;
  border-radius: 18px;
  background: #2a201a;

  h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: #fbf6ec;
  }
}

.mk-dash-attention__list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    font-size: 14px;
    line-height: 1.5;
    color: #e8ddd0;
  }
}

.mk-dash-attention__empty {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #e8ddd0;
}

.mk-dash-attention__dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 7px;
  border-radius: 999px;

  &--warning {
    background: var(--mk-amber-dot);
  }

  &--muted {
    background: var(--mk-shell-text);
  }
}

.mk-dash-attention__action {
  min-height: 44px;
  margin-top: 4px;
  border-radius: var(--mk-radius-sm);
  background: #fbf6ec;
  color: var(--mk-ink);
  font-size: 15px;
  font-weight: 600;
}
</style>
