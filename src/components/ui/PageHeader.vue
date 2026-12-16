<template>
  <div class="mk-page-header">
    <div class="mk-page-header__text">
      <h1 class="mk-page-header__title mk-serif">{{ title }}</h1>
      <p v-if="subtitle || $slots.subtitle" class="mk-page-header__subtitle">
        <slot name="subtitle">{{ subtitle }}</slot>
      </p>
    </div>
    <div v-if="$slots.actions" class="mk-page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "PageHeader" });

defineProps<{
  title: string;
  /** Linha de apoio, ex.: "61 cadastrados nesta clínica". */
  subtitle?: string;
}>();
</script>

<style scoped lang="scss">
.mk-page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px;
}

.mk-page-header__text {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.mk-page-header__title {
  margin: 0;
  font-size: 30px;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-page-header__subtitle {
  margin: 0;
  font-size: 15px;
  color: var(--mk-graphite);
}

.mk-page-header__actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
</style>
