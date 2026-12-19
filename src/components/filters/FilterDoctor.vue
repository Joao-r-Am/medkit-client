<template>
  <q-select
    v-model="model"
    :options="filteredOptions"
    multiple
    use-chips
    use-input
    input-debounce="0"
    option-label="name"
    option-value="id"
    emit-value
    map-options
    outlined
    dense
    clearable
    label="Profissional"
    :placeholder="model.length ? undefined : 'Todos os profissionais'"
    class="filter-doctor"
    @filter="onFilter"
  >
    <!-- Cor de cada profissional: a mesma dos blocos no calendário e na semana -->
    <template #option="scope">
      <q-item v-bind="scope.itemProps" data-test="doctor-option">
        <q-item-section side class="filter-doctor__side">
          <span
            class="filter-doctor__swatch"
            :style="{ backgroundColor: professionalColor(scope.opt.id) }"
            aria-hidden="true"
          />
        </q-item-section>
        <q-item-section>{{ scope.opt.name ?? "Profissional" }}</q-item-section>
      </q-item>
    </template>

    <template #selected-item="scope">
      <q-chip
        removable
        dense
        class="filter-doctor__chip"
        :tabindex="scope.tabindex"
        data-test="doctor-chip"
        @remove="scope.removeAtIndex(scope.index)"
      >
        <span
          class="filter-doctor__swatch"
          :style="{ backgroundColor: professionalColor(scope.opt.id) }"
          aria-hidden="true"
        />
        {{ scope.opt.name ?? "Profissional" }}
      </q-chip>
    </template>

    <template #no-option>
      <q-item>
        <q-item-section class="text-grey">
          Nenhum resultado encontrado
        </q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { subscribe } from "@/services/clinic-lifecycle";
import { professionalColor } from "@/utils/appointment-utils";

defineOptions({ name: "FilterDoctor" });

const props = defineProps<{
  professionals: { id: string; name?: string }[];
}>();

const model = defineModel<string[]>({ default: () => [] });

const needle = ref("");

// Precisa ser derivado: os profissionais chegam de forma assíncrona e um
// snapshot feito no setup deixaria o select permanentemente vazio.
const filteredOptions = computed(() => {
  const term = needle.value.toLowerCase();
  return props.professionals.filter(option =>
    (option.name ?? "").toLowerCase().includes(term)
  );
});

function onFilter(inputValue: string, update: (callback: () => void) => void) {
  update(() => {
    needle.value = inputValue;
  });
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  unsubscribe = subscribe(() => {
    needle.value = "";
  });
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.filter-doctor__side {
  padding-right: 10px;
}

.filter-doctor__swatch {
  display: inline-block;
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  box-shadow: 0 0 0 1px rgba(34, 26, 21, 0.12);
}

.filter-doctor__chip {
  gap: 6px;
  color: var(--mk-ink);
  background: var(--mk-sand);
  border: 1px solid var(--mk-line);
}
</style>
