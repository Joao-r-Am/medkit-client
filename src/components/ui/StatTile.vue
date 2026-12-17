<template>
  <div class="mk-stat-tile mk-surface">
    <span class="mk-stat-tile__label">{{ label }}</span>
    <q-skeleton v-if="loading" type="text" width="48px" height="40px" />
    <span v-else class="mk-stat-tile__value mk-num">{{ value }}</span>
    <!-- Complemento visual opcional (barra de progresso, variação etc.) -->
    <slot v-if="!loading" />
    <span v-if="hint" class="mk-stat-tile__hint">{{ hint }}</span>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "StatTile" });

defineProps<{
  label: string;
  value: string | number;
  hint?: string;
  loading?: boolean;
}>();
</script>

<style scoped lang="scss">
.mk-stat-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px 22px;
  min-width: 0;
}

.mk-stat-tile__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--mk-muted);
}

.mk-stat-tile__value {
  font-size: 32px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-stat-tile__hint {
  font-size: 13px;
  color: var(--mk-graphite);
}
</style>
