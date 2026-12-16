<template>
  <span class="mk-brand" :class="`mk-brand--${tone}`">
    <span class="mk-brand__mark" :style="markStyle">
      <svg
        :width="iconSize"
        :height="iconSize"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path
          d="M6.4 1.6h3.2v3.2h3.2v3.2H9.6v3.2H6.4V8H3.2V4.8h3.2z"
          :fill="tone === 'light' ? '#C13A26' : '#D9452F'"
        />
      </svg>
    </span>
    <span v-if="showName" class="mk-brand__name">MedKit</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";

defineOptions({ name: "BrandMark" });

const props = withDefaults(
  defineProps<{
    /** light: marca clara sobre fundo escuro (menu); dark: sobre fundo claro. */
    tone?: "light" | "dark";
    size?: number;
    showName?: boolean;
  }>(),
  { tone: "light", size: 32, showName: true }
);

const iconSize = computed(() => Math.round(props.size * 0.56));
const markStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`
}));
</script>

<style scoped lang="scss">
.mk-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.mk-brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  flex: none;
}

.mk-brand--light .mk-brand__mark {
  background: #fbf6ec;
}

.mk-brand--dark .mk-brand__mark {
  background: var(--mk-shell);
}

.mk-brand__name {
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.mk-brand--light .mk-brand__name {
  color: #fbf6ec;
}

.mk-brand--dark .mk-brand__name {
  color: var(--mk-ink);
}
</style>
