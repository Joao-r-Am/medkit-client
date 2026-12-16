<template>
  <q-layout view="lHh LpR lFf" class="mk-layout">
    <!--
      Desktop (≥ 900px): menu lateral fixo + cabeçalho branco.
      Celular (< 900px): sem menu lateral; topo compacto + barra inferior.
      O corte vem de useCompact (mesmo das tabelas e modais).
    -->
    <q-drawer
      v-if="!compact"
      :model-value="true"
      side="left"
      :width="248"
      :breakpoint="0"
      behavior="desktop"
      class="mk-layout__drawer"
    >
      <AppSidebar />
    </q-drawer>

    <q-header class="mk-layout__header">
      <AppTopbar :title="title" :compact="compact" />
    </q-header>

    <q-footer v-if="compact" class="mk-layout__footer">
      <AppBottomNav />
    </q-footer>

    <q-page-container>
      <!--
        Por padrão a página cresce com o conteúdo e rola normalmente (tabelas
        mostram todas as linhas). `fit` prende a página na altura da janela,
        para telas que rolam por dentro (calendário e agenda semanal).
      -->
      <q-page
        class="mk-layout__page flex column"
        :class="{ 'overflow-hidden': fit, 'mk-layout__page--compact': compact }"
        :style-fn="fit ? fitStyleFn : undefined"
      >
        <slot />
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import AppBottomNav from "@/components/layout/AppBottomNav.vue";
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

// Cabeçalho e rodapé brancos/escuros vêm dos próprios componentes
.mk-layout__header,
.mk-layout__footer {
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
