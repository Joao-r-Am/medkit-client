<template>
  <q-select
    v-bind="$attrs"
    v-model="model"
    :options="filteredOptions"
    :option-label="optionLabel"
    :option-value="optionValue"
    :loading="showLoading"
    emit-value
    map-options
    use-input
    hide-selected
    fill-input
    input-debounce="250"
    outlined
    dense
    :clearable="showClear"
    :label="label"
    :placeholder="placeholder"
    :error="!!error"
    :error-message="error"
    @filter="onFilter"
    @popup-show="onPopupShow"
    @clear="onClear"
  >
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
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import services from "@/services";
import { subscribe } from "@/services/clinic-lifecycle";
import { clinicScope } from "@/services/queries";
import type {
  SelectOption,
  SelectOptionsParams,
  SelectOrder,
  SelectResource
} from "@/interfaces/selects";

defineOptions({ name: "SelectField", inheritAttrs: false });

type RemoteFilter = Partial<
  Pick<SelectOptionsParams, "professionalId" | "ids">
>;

const props = withDefaults(
  defineProps<{
    /** Registros quaisquer: o rótulo e o valor saem de `optionLabel`/`optionValue`. */
    options: object[];
    optionLabel?: string;
    optionValue?: string;
    label?: string;
    placeholder?: string;
    error?: string;
    showClear?: boolean;
    resource?: SelectResource;
    filterParams?: RemoteFilter;
    limit?: number;
  }>(),
  {
    optionLabel: "name",
    optionValue: "id",
    placeholder: "",
    error: "",
    showClear: false,
    filterParams: () => ({}),
    limit: 20
  }
);

const model = defineModel<unknown>();

const remoteOptions = ref<object[]>([]);
const localNeedle = ref("");
const isLoading = ref(false);
const initialCache = new Map<string, SelectOption[]>();

/** Lê o rótulo da opção pela chave configurada (`optionLabel`). */
function labelOf(option: object): string {
  const value = (option as Record<string, unknown>)[props.optionLabel];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}
const showLoading = computed(() => isLoading.value && !model.value);
let requestSequence = 0;
let menuUpdate: ((callback: () => void) => void) | null = null;
let lastFetched: { key: string; q: string; order: SelectOrder } | null = null;

function remoteKey() {
  return `${clinicScope()}:${props.resource ?? ""}:${JSON.stringify(props.filterParams ?? {})}`;
}

const filteredOptions = computed<object[]>(() => {
  if (!props.resource) {
    const needle = localNeedle.value.trim().toLowerCase();
    if (!needle) return props.options;
    return props.options.filter(option =>
      labelOf(option).toLowerCase().includes(needle)
    );
  }
  return remoteOptions.value;
});

async function loadRemoteOptions(search: string) {
  if (!props.resource) return;

  const q = search.trim();
  const order: SelectOrder = q ? "name" : "recent";
  const key = remoteKey();

  if (
    lastFetched?.key === key &&
    lastFetched.q === q &&
    lastFetched.order === order
  ) {
    return;
  }

  if (!q && initialCache.has(key)) {
    const cached = initialCache.get(key)!;
    lastFetched = { key, q, order };
    remoteOptions.value = cached;
    menuUpdate?.(() => {
      remoteOptions.value = cached;
    });
    return;
  }

  lastFetched = { key, q, order };

  const sequence = ++requestSequence;
  isLoading.value = true;

  try {
    const options = await services.selects.getAll({
      resource: props.resource,
      q: q || undefined,
      order,
      limit: props.limit,
      ...props.filterParams
    });

    if (sequence !== requestSequence) return;
    if (!q) initialCache.set(key, options);
    remoteOptions.value = options;
    menuUpdate?.(() => {
      remoteOptions.value = options;
    });
  } catch {
    if (sequence !== requestSequence) return;
    lastFetched = null;
    if (!q) initialCache.delete(key);
    remoteOptions.value = [];
    menuUpdate?.(() => {
      remoteOptions.value = [];
    });
  } finally {
    if (sequence === requestSequence) isLoading.value = false;
  }
}

function onFilter(inputValue: string, update: (callback: () => void) => void) {
  menuUpdate = update;
  update(() => {});

  if (!props.resource) {
    update(() => {
      localNeedle.value = inputValue;
    });
    return;
  }

  const needle = (inputValue ?? "").trim();
  if (!needle) return;

  void loadRemoteOptions(needle);
}

function onPopupShow() {
  void loadRemoteOptions("");
}

function resetRemoteState() {
  requestSequence += 1;
  isLoading.value = false;
  lastFetched = null;
  initialCache.clear();
  remoteOptions.value = [];
  void loadRemoteOptions("");
}

watch(remoteKey, resetRemoteState);

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  unsubscribe = subscribe(resetRemoteState);
});

onUnmounted(() => {
  unsubscribe?.();
});

function onClear() {
  model.value = undefined;
}
</script>
