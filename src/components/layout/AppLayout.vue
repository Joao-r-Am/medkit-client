<template>
  <q-layout view="lHh LpR lFf" class="mk-layout">
    <!--
      Desktop (≥ 900px): menu lateral fixo + cabeçalho branco.
      Celular (< 900px): o mesmo menu abre por cima da página pelo botão do
      topo e fecha ao escolher um item. O corte vem de useCompact (mesmo das
      tabelas e modais).
    -->
    <q-drawer
      v-model="drawerOpen"
      side="left"
      :width="compact ? 280 : 248"
      :breakpoint="0"
      :behavior="compact ? 'mobile' : 'desktop'"
      :overlay="compact"
      class="mk-layout__drawer"
      data-test="layout-drawer"
    >
      <AppSidebar @navigate="closeOnCompact" />
    </q-drawer>

    <q-header class="mk-layout__header">
      <AppTopbar
        :title="title"
        :compact="compact"
        @toggle-menu="drawerOpen = !drawerOpen"
      />
    </q-header>

    <q-page-container>
      <!--
        Por padrão a página cresce com o conteúdo e rola normalmente (tabelas
        mostram todas as linhas). `fit` prende a página na altura da janela,
        para telas que rolam por dentro (calendário e agenda semanal).
      -->
      <q-page
        class="mk-layout__page column no-wrap"
        :class="{ 'overflow-hidden': fit, 'mk-layout__page--compact': compact }"
        :style-fn="fit ? fitStyleFn : undefined"
      >
        <slot />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import AppSidebar from "@/components/layout/AppSidebar.vue";
import AppTopbar from "@/components/layout/AppTopbar.vue";
import { useCompact } from "@/composables/useCompact";

defineOptions({ name: "AppLayout" });

withDefaults(
  defineProps<{
    /** Título da página no breadcrumb (vence o rótulo do item do menu). */
    title?: string;
    /** Prende a página na altura da janela (rolagem dentro dos componentes). */
    fit?: boolean;
  }>(),
  { title: "", fit: false }
);

const compact = useCompact();

// No desktop o menu fica sempre aberto; no celular começa fechado.
const drawerOpen = ref(!compact.value);
watch(compact, isCompact => {
  drawerOpen.value = !isCompact;
});

function closeOnCompact() {
  if (compact.value) drawerOpen.value = false;
}

// Mesma fórmula do padrão do Quasar, mas com `height` em vez de `minHeight`:
// a página não cresce e cada componente rola por dentro.
function fitStyleFn(offset: number, height: number) {
  return { height: `${height - offset}px` };
}
</script>

<style scoped lang="scss">
.mk-layout {
  background: var(--mk-ivory);
}

.mk-layout__drawer {
  :deep(.q-drawer) {
    background: var(--mk-shell);
  }
}

// O fundo branco do cabeçalho vem do próprio AppTopbar
.mk-layout__header {
  background: transparent;
  color: inherit;
}

.mk-layout__page {
  padding: 24px 28px;
  gap: 18px;

  &--compact {
    padding: 18px 16px;
    gap: 16px;
  }
}
</style>
