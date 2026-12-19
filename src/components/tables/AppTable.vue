<template>
  <div class="app-table-swap">
    <!--
      Raiz única com v-show (não v-if): o q-table não remonta a cada troca de
      loading e preserva scroll/ordenação; a classe que as páginas passam
      (`col app-table-frame`) herda para o wrapper.
    -->
    <AppSkeletonTable v-show="loading" :columns="columns" :rows="6" />
    <q-table
      v-show="!loading"
      :pagination="tablePagination"
      class="app-table"
      :class="{ 'app-table--cards': compact }"
      flat
      :grid="compact"
      :hide-header="compact"
      :rows="rows"
      :columns="columns"
      row-key="id"
      :rows-per-page-options="ROWS_PER_PAGE"
      :no-data-label="noDataLabel"
      binary-state-sort
      @update:pagination="onPagination"
      @request="onRequest"
    >
      <template #header="headerProps">
        <q-tr :props="headerProps" class="app-table__header">
          <q-th
            v-for="col in headerProps.cols"
            :key="col.name"
            :props="headerProps"
            :class="{ 'app-table__actions': col.name === 'actions' }"
          >
            {{ col.label }}
          </q-th>
        </q-tr>
      </template>

      <!--
        Célula genérica: usa o slot `cell-<coluna>` da página quando existe.
        O mesmo slot alimenta o cartão do modo compacto, então a página
        escreve o conteúdo da célula uma vez só. Slots `body-cell-<coluna>`
        da página continuam valendo (passam direto ao q-table).
      -->
      <template #body-cell="cellProps">
        <q-td
          :props="cellProps"
          :class="{ 'app-table__actions': cellProps.col.name === 'actions' }"
        >
          <slot :name="`cell-${cellProps.col.name}`" v-bind="cellProps">
            {{ cellProps.value }}
          </slot>
        </q-td>
      </template>

      <template v-if="!$slots.item" #item="itemProps">
        <div class="app-table-card">
          <div class="app-table-card__title">
            <slot
              :name="`cell-${titleColumn(itemProps.cols).name}`"
              v-bind="cellScope(itemProps, titleColumn(itemProps.cols))"
            >
              {{ titleColumn(itemProps.cols).value }}
            </slot>
          </div>

          <dl class="app-table-card__fields">
            <template
              v-for="col in detailColumns(itemProps.cols)"
              :key="col.name"
            >
              <dt>{{ col.label }}</dt>
              <dd>
                <slot
                  :name="`cell-${col.name}`"
                  v-bind="cellScope(itemProps, col)"
                >
                  {{ col.value }}
                </slot>
              </dd>
            </template>
          </dl>

          <div
            v-if="actionsColumn(itemProps.cols)"
            class="app-table-card__actions"
          >
            <slot
              name="cell-actions"
              v-bind="cellScope(itemProps, actionsColumn(itemProps.cols)!)"
            />
          </div>
        </div>
      </template>

      <template #bottom="bottomProps">
        <div class="app-table__bottom">
          <span class="app-table__range">
            Mostrando
            <strong class="mk-num">{{ rangeLabel }}</strong>
          </span>

          <label class="app-table__per-page">
            Linhas por página
            <q-select
              v-model="rowsPerPage"
              :options="ROWS_PER_PAGE"
              outlined
              dense
              options-dense
              aria-label="Linhas por página"
              class="app-table__per-page-select"
            />
          </label>

          <span class="app-table__pager">
            <q-btn
              class="mk-icon-btn"
              icon="sym_o_chevron_left"
              aria-label="Página anterior"
              :disable="bottomProps.isFirstPage"
              @click="bottomProps.prevPage"
            />
            <q-btn
              class="mk-icon-btn"
              icon="sym_o_chevron_right"
              aria-label="Próxima página"
              :disable="bottomProps.isLastPage"
              @click="bottomProps.nextPage"
            />
          </span>
        </div>
      </template>

      <template
        v-for="name in passthroughSlots"
        :key="name"
        #[name]="slotProps"
      >
        <slot :name="name" v-bind="slotProps ?? {}" />
      </template>
    </q-table>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useSlots, watch } from "vue";
import type { QTableColumn } from "quasar";
import AppSkeletonTable from "@/components/feedback/AppSkeletonTable.vue";
import { useCompact } from "@/composables/useCompact";
import { subscribe } from "@/services/clinic-lifecycle";

type TablePagination = {
  sortBy: string | null;
  descending: boolean;
  page: number;
  rowsPerPage: number;
};

/** Coluna como o q-table entrega nos slots de item (com o valor calculado). */
type ItemColumn = QTableColumn & { value: unknown };

type ItemScope = {
  row: Record<string, unknown>;
  rowIndex: number;
  key: unknown;
  cols: ItemColumn[];
};

/**
 * Escopo dos slots `cell-<coluna>`. A linha é `any` de propósito: cada página
 * tipa os próprios dados, e o q-table também entrega `row: any` nos slots.
 */
type CellScope = {
  // oxlint-disable-next-line no-explicit-any
  row: any;
  col: QTableColumn;
  // oxlint-disable-next-line no-explicit-any
  value: any;
  rowIndex: number;
  key: unknown;
};

defineOptions({ name: "AppTable" });

defineSlots<
  {
    [name: `cell-${string}`]: (scope: CellScope) => unknown;
  } & {
    // oxlint-disable-next-line no-explicit-any
    [name: string]: ((scope: any) => unknown) | undefined;
  }
>();

const ROWS_PER_PAGE = [10, 25, 50];

const props = withDefaults(
  defineProps<{
    rows: Record<string, unknown>[];
    columns: QTableColumn[];
    /** Mostra o skeleton no lugar da tabela enquanto o dado carrega. */
    loading?: boolean;
    noDataLabel?: string;
    /**
     * Total no servidor. Quando informado, a tabela pagina no servidor: as
     * linhas são só a página atual e cada troca de página emite `request`.
     */
    total?: number | undefined;
  }>(),
  { loading: false, noDataLabel: "Nenhum registro encontrado." }
);

const emit = defineEmits<{
  request: [value: { page: number; rowsPerPage: number }];
}>();

const slots = useSlots();
const compact = useCompact();

/** Slots tratados aqui dentro não são repassados ao q-table. */
const OWN_SLOTS = new Set(["header", "body-cell", "bottom"]);

const passthroughSlots = computed(() =>
  Object.keys(slots).filter(
    name => !OWN_SLOTS.has(name) && !name.startsWith("cell-")
  )
);

function initialPagination(): TablePagination {
  return { sortBy: null, descending: false, page: 1, rowsPerPage: 10 };
}

const pagination = ref<TablePagination>(initialPagination());

const serverMode = computed(() => props.total !== undefined);

/** No modo servidor o q-table precisa do `rowsNumber` para saber o total. */
const tablePagination = computed(() =>
  serverMode.value
    ? { ...pagination.value, rowsNumber: props.total ?? 0 }
    : pagination.value
);

function onPagination(value: TablePagination) {
  pagination.value = {
    sortBy: value.sortBy,
    descending: value.descending,
    page: value.page,
    rowsPerPage: value.rowsPerPage
  };
}

function onRequest(request: { pagination: TablePagination }) {
  onPagination(request.pagination);
  emit("request", {
    page: request.pagination.page,
    rowsPerPage: request.pagination.rowsPerPage
  });
}

const rowsPerPage = computed({
  get: () => pagination.value.rowsPerPage,
  set: value => {
    pagination.value = { ...pagination.value, rowsPerPage: value, page: 1 };
    // Sempre avisa: quem pagina no servidor precisa manter o mesmo tamanho
    // de página mesmo quando a troca acontece no modo local (ex.: na busca).
    emit("request", { page: 1, rowsPerPage: value });
  }
});

const rangeLabel = computed(() => {
  const total = serverMode.value ? (props.total ?? 0) : props.rows.length;
  if (total === 0) return "0 de 0";
  const { page, rowsPerPage: perPage } = pagination.value;
  const first = (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, total);
  const fmt = (value: number) => value.toLocaleString("pt-BR");
  return `${fmt(first)}–${fmt(last)} de ${fmt(total)}`;
});

function titleColumn(cols: ItemColumn[]): ItemColumn {
  return cols[0]!;
}

function actionsColumn(cols: ItemColumn[]): ItemColumn | undefined {
  return cols.find(col => col.name === "actions");
}

function detailColumns(cols: ItemColumn[]): ItemColumn[] {
  return cols.slice(1).filter(col => col.name !== "actions");
}

/** Mesmo formato de escopo do slot de célula (`row`, `col`, `value`). */
function cellScope(item: ItemScope, col: ItemColumn) {
  return {
    row: item.row,
    rowIndex: item.rowIndex,
    key: item.key,
    col,
    value: col.value
  };
}

watch(
  () => props.rows,
  () => {
    // No modo servidor as linhas mudam a cada página: quem manda é o `request`.
    if (serverMode.value) return;
    pagination.value = { ...pagination.value, page: 1 };
  }
);

// Entrar ou sair do modo servidor (ex.: busca nos exames) volta à página 1.
watch(serverMode, () => {
  pagination.value = { ...pagination.value, page: 1 };
});

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  unsubscribe = subscribe(() => {
    pagination.value = initialPagination();
  });
});

onUnmounted(() => {
  unsubscribe?.();
});

defineExpose({
  pagination
});
</script>

<style scoped lang="scss">
// Wrapper herda `col app-table-frame` do elemento raiz (fallthrough) e empilha
// skeleton/tabela; `flex: 1` espelha o utilitário `.col` do Quasar.
.app-table-swap {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
}

// A tabela cresce com as linhas (quem rola é a página) e cabe na largura:
// as células quebram o texto em vez de empurrar colunas para fora.
.app-table {
  margin: 0 !important;
  width: 100%;
  overflow: hidden;
  border: 1px solid #ede3d2;
  border-radius: 18px;
  background: #fff;

  // Rede de segurança: só rola na horizontal se algo não puder quebrar
  :deep(.q-table__middle) {
    overflow-x: auto;
    overflow-y: visible;
  }

  :deep(.q-table) {
    width: 100%;
  }

  :deep(.q-table th),
  :deep(.q-table td) {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  // Colunas curtas (código, duração, tags…) ficam numa linha só: sem isso o
  // `overflow-wrap: anywhere` parte um código TUSS no meio e a linha cresce.
  // Uso na página: `classes: "app-table__nowrap"` (+ headerClasses) na coluna.
  :deep(.q-table th.app-table__nowrap),
  :deep(.q-table td.app-table__nowrap) {
    white-space: nowrap;
    overflow-wrap: normal;
  }

  // Coluna de ações: só a largura dos botões, sempre lado a lado
  :deep(.app-table__actions) {
    width: 1%;
    white-space: nowrap;
    text-align: right;
  }

  :deep(.app-table__header) th {
    padding: 12px 16px;
    background: #f9f3e8;
    border-bottom: 1px solid #ede3d2;
    color: var(--mk-muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  :deep(tbody td) {
    padding: 14px 16px;
    height: auto;
    font-size: 14px;
    color: var(--mk-graphite);
    border-bottom: 1px solid #f3ecde;
    vertical-align: middle;
  }

  :deep(tbody tr:last-child td) {
    border-bottom: 0;
  }

  :deep(tbody tr:hover > td) {
    background: #fcf8f1;
  }

  :deep(.q-table__bottom) {
    padding: 0;
    min-height: 0;
    border-top: 1px solid #ede3d2;
  }

  :deep(.q-table__bottom--nodata) {
    padding: 24px 20px;
    color: var(--mk-muted);
    font-size: 14px;
  }

  // Modo cartão (< 900px): sem moldura externa, cada linha vira um cartão
  &--cards {
    border: 0;
    border-radius: 0;
    background: transparent;

    :deep(.q-table__grid-content) {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    :deep(.q-table__bottom) {
      margin-top: 12px;
      border: 1px solid #ede3d2;
      border-radius: var(--mk-radius-md);
      overflow: hidden;
    }
  }
}

.app-table__bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 20px;
  background: #faf5ec;
  font-size: 14px;
  color: var(--mk-graphite);

  strong {
    font-weight: 600;
    color: var(--mk-ink);
  }
}

.app-table__per-page {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-table__per-page-select {
  width: 76px;

  :deep(.q-field__control) {
    min-height: 36px;
    height: 36px;
    background: #fff;
  }

  :deep(.q-field__native),
  :deep(.q-field__append) {
    min-height: 36px;
    height: 36px;
  }
}

.app-table__pager {
  display: flex;
  gap: 6px;
}

.app-table-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid #ede3d2;
  border-radius: var(--mk-radius-md);
  background: #fff;
}

.app-table-card__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--mk-ink);
  min-width: 0;
}

.app-table-card__fields {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  margin: 0;
  font-size: 14px;

  dt {
    color: var(--mk-muted);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    align-self: center;
  }

  dd {
    margin: 0;
    color: var(--mk-graphite);
    min-width: 0;
  }
}

.app-table-card__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;

  // Alvo de 44px no toque
  :deep(.mk-row-action) {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
