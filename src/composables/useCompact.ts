import { computed } from "vue";
import { useQuasar } from "quasar";

/**
 * Corte do layout compacto do redesign: abaixo de 900px o menu lateral vira
 * barra inferior, as tabelas viram cartões e os modais sobem como folha.
 */
export const COMPACT_BREAKPOINT = 900;

export function useCompact() {
  const $q = useQuasar();
  return computed(() => $q.screen.width < COMPACT_BREAKPOINT);
}
