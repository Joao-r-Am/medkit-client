import { computed } from "vue";
import { useCompact } from "@/composables/useCompact";

/**
 * Props do QDialog no padrão do redesign: centralizado no desktop e, abaixo
 * de 900px, sobe como folha de baixo ocupando a largura toda.
 *
 * Uso: `<q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">`
 */
export function useSheetDialog() {
  const compact = useCompact();

  const sheetProps = computed(() =>
    compact.value
      ? { position: "bottom" as const, fullWidth: true }
      : { position: "standard" as const }
  );

  return { compact, sheetProps };
}
