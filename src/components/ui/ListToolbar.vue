<template>
  <!--
    Barra de filtros das listagens: busca à esquerda, filtros extras no slot
    padrão (selects, intervalo de datas), chips de filtro rápido e "Limpar
    filtros" quando há algo aplicado.
  -->
  <div class="mk-list-toolbar">
    <q-input
      v-if="searchable"
      :model-value="search"
      class="mk-list-toolbar__search"
      outlined
      dense
      clearable
      :debounce="debounce"
      :placeholder="searchPlaceholder"
      :aria-label="searchPlaceholder"
      @update:model-value="value => emit('update:search', String(value ?? ''))"
    >
      <template #prepend>
        <q-icon name="sym_o_search" size="20px" class="text-muted" />
      </template>
    </q-input>

    <slot />

    <div
      v-if="chips && chips.length"
      class="mk-list-toolbar__chips"
      role="group"
      :aria-label="chipsLabel"
    >
      <button
        v-for="chip in chips"
        :key="chip.value"
        type="button"
        class="mk-chip"
        :class="{ 'mk-chip--active': chip.value === chip_ }"
        :aria-pressed="chip.value === chip_"
        :disabled="chip.disabled"
        @click="emit('update:chip', chip.value)"
      >
        {{ chip.label }}
      </button>
    </div>

    <q-btn
      v-if="clearable"
      flat
      color="primary"
      class="mk-list-toolbar__clear"
      label="Limpar filtros"
      @click="emit('clear')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

export type ToolbarChip = { label: string; value: string; disabled?: boolean };

defineOptions({ name: "ListToolbar" });

const props = withDefaults(
  defineProps<{
    search?: string;
    searchPlaceholder?: string;
    searchable?: boolean;
    debounce?: number;
    chips?: ToolbarChip[];
    chip?: string;
    chipsLabel?: string;
    /** Mostra "Limpar filtros" (a página decide quando há filtro aplicado). */
    clearable?: boolean;
  }>(),
  {
    search: "",
    searchPlaceholder: "Buscar",
    searchable: true,
    debounce: 250,
    chips: () => [],
    chip: "",
    chipsLabel: "Filtro rápido",
    clearable: false
  }
);

const emit = defineEmits<{
  "update:search": [value: string];
  "update:chip": [value: string];
  clear: [];
}>();

// `chip` colide com a variável do v-for no template
const chip_ = computed(() => props.chip);
</script>

<style scoped lang="scss">
.mk-list-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border-radius: var(--mk-radius-md);
  background: #fff;
  border: 1px solid #ede3d2;
}

.mk-list-toolbar__search {
  flex: 1 1 260px;
  min-width: 0;

  :deep(.q-field__control) {
    height: 44px;
    background: var(--mk-ivory);
  }

  :deep(.q-field__control:before) {
    border-color: var(--mk-line);
  }

  :deep(.q-field__marginal) {
    height: 44px;
  }
}

.mk-list-toolbar__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mk-chip {
  display: inline-flex;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--mk-line);
  background: #fff;
  color: var(--mk-graphite);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.15s,
    color 0.15s;

  &:hover:not(:disabled) {
    background: var(--mk-sand);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &--active,
  &--active:hover:not(:disabled) {
    border-color: var(--mk-ink);
    background: var(--mk-ink);
    color: #fbf6ec;
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }
}

.mk-list-toolbar__clear {
  min-height: 36px;
}
</style>
