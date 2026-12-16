<template>
  <span class="mk-soon-badge" :title="hint">{{ label }}</span>
</template>

<script setup lang="ts">
defineOptions({ name: "SoonBadge" });

withDefaults(
  defineProps<{
    /** "Em breve" para recursos sem backend, "Em desenvolvimento" na landing. */
    label?: string;
    hint?: string;
  }>(),
  {
    label: "Em breve",
    hint: "Este recurso ainda não está disponível."
  }
);
</script>

<style scoped lang="scss">
.mk-soon-badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--mk-amber-soft);
  color: #7a5912;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  vertical-align: middle;
}
</style>
