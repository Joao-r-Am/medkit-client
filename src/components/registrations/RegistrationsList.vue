<template>
  <div class="app-registrations flex column">
    <div class="row items-center justify-between q-mb-md q-gutter-y-sm">
      <div></div>
      <slot name="header-actions" />
    </div>

    <div class="app-registrations__panel app-table-frame flex column">
      <div
        v-if="hasError"
        class="col column items-center justify-center q-py-xl"
      >
        <i class="fa-solid fa-triangle-exclamation text-h4 text-red-300"></i>
        <p class="text-caption text-grey-6 q-mt-sm">
          Erro ao carregar os dados. Tente novamente.
        </p>
      </div>
      <div
        v-else-if="items.length === 0 && !isLoading"
        class="col column items-center justify-center q-py-xl"
      >
        <i
          :class="icon ?? 'fa-regular fa-folder-open'"
          class="text-h4 text-grey-4"
        ></i>
        <p class="text-caption text-grey-6 q-mt-sm">
          {{ emptyMessage ?? "Nenhum registro encontrado." }}
        </p>
      </div>
      <AppTable
        ref="tableRef"
        :loading="isLoading"
        :rows="items"
        :columns="columns"
        :pagination="{
          sortBy: null,
          descending: false,
          page: 0,
          rowsPerPage: 50
        }"
      >
        <template v-for="(_, name) in $slots" :key="name" #[name]="slotProps">
          <slot :name="name" v-bind="slotProps ?? {}" />
        </template>
      </AppTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { QTableColumn } from "quasar";
import AppTable from "@/components/tables/AppTable.vue";
import { isStaleError } from "@/services/queries";

defineOptions({ name: "RegistrationsList" });

const props = defineProps<{
  title: string;
  icon?: string;
  columns: QTableColumn[];
  emptyMessage?: string;
  fetchData: (params: {
    page: number;
    limit: number;
  }) => Promise<Record<string, unknown>[]>;
}>();

const tableRef = ref<InstanceType<typeof AppTable> | null>(null);
const isLoading = ref(true);
const hasError = ref(false);
const items = ref<Record<string, unknown>[]>([]);

async function reload() {
  isLoading.value = true;
  hasError.value = false;
  try {
    const data = await props.fetchData({ page: 1, limit: 100 });
    items.value = data ?? [];
  } catch (error) {
    if (isStaleError(error)) return;
    hasError.value = true;
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  void reload();
});

defineExpose({ reload });
</script>

<style scoped lang="scss">
// `width: 100%` é obrigatório: dentro do `q-page` (flex column) o
// `margin: 0 auto` cancela o `align-items: stretch` e, sem largura definida,
// a coluna encolheria até o conteúdo em vez de ocupar a área disponível.
.app-registrations {
  width: 100%;
}

.app-registrations__title {
  margin: 0;
  font-size: clamp(1.5rem, 3vw, 2rem);
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #111827;
}

.app-registrations__subtitle {
  margin: 4px 0 0;
  font-size: 0.875rem;
  color: #6b7280;
}

:deep(.app-registrations__panel) {
  // A AppTable já tem moldura própria; o painel só organiza o conteúdo.
  min-width: 0;
}
</style>
