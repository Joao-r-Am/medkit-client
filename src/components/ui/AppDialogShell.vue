<template>
  <!--
    Cartão padrão dos modais do redesign. Fica DENTRO do q-dialog de cada
    modal (o useDialogPluginComponent exige o QDialog na raiz do componente):

      <q-dialog ref="dialogRef" v-bind="sheetProps" @hide="onDialogHide">
        <AppDialogShell title="Novo paciente" @close="onDialogCancel">
          …campos…
          <template #footer-hint>O CPF evita cadastro duplicado</template>
          <template #actions>…botões…</template>
        </AppDialogShell>
      </q-dialog>
  -->
  <q-card
    class="mk-dialog"
    :class="[`mk-dialog--${size}`, { 'mk-dialog--sheet': compact }]"
  >
    <div v-if="compact" class="mk-dialog__handle" aria-hidden="true" />

    <header class="mk-dialog__header">
      <slot name="leading" />
      <div class="mk-dialog__heading">
        <h2 class="mk-dialog__title">{{ title }}</h2>
        <span v-if="subtitle" class="mk-dialog__subtitle">{{ subtitle }}</span>
      </div>
      <q-btn
        flat
        class="mk-dialog__close"
        icon="sym_o_close"
        :aria-label="`Fechar ${title}`"
        @click="emit('close')"
      />
    </header>

    <div class="mk-dialog__body scroll">
      <slot />
    </div>

    <footer v-if="$slots.actions" class="mk-dialog__footer">
      <span v-if="$slots['footer-hint']" class="mk-dialog__hint">
        <slot name="footer-hint" />
      </span>
      <div class="mk-dialog__actions">
        <slot name="actions" />
      </div>
    </footer>
  </q-card>
</template>

<script setup lang="ts">
import { useCompact } from "@/composables/useCompact";

defineOptions({ name: "AppDialogShell" });

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    /** md: 640px (cadastros); lg: 820px (agendamento, convite). */
    size?: "sm" | "md" | "lg";
  }>(),
  { size: "md" }
);

const emit = defineEmits<{ close: [] }>();

const compact = useCompact();
</script>

<style scoped lang="scss">
.mk-dialog {
  width: 100%;
  display: flex;
  flex-direction: column;
  max-height: 90vh;
  overflow: hidden;
  border-radius: var(--mk-radius-lg) !important;
  background: #fff;
  box-shadow:
    0 1px 2px rgba(34, 26, 21, 0.06),
    0 24px 56px rgba(34, 26, 21, 0.18);

  &--sm {
    max-width: 480px;
  }
  &--md {
    max-width: 640px;
  }
  &--lg {
    max-width: 820px;
  }

  &--sheet {
    max-width: none;
    max-height: 92vh;
    border-radius: 24px 24px 0 0 !important;
    background: var(--mk-ivory);
  }
}

.mk-dialog__handle {
  width: 40px;
  height: 4px;
  margin: 10px auto 0;
  border-radius: 999px;
  background: var(--mk-field);
}

.mk-dialog__header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px 24px;
  border-bottom: 1px solid #f1e9da;
}

.mk-dialog__heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.mk-dialog__title {
  margin: 0;
  font-size: 20px;
  line-height: 1.25;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-dialog__subtitle {
  font-size: 14px;
  color: var(--mk-graphite);
}

.mk-dialog__close {
  margin-left: auto;
  width: 44px;
  height: 44px;
  padding: 0;
  background: var(--mk-sand);
  color: var(--mk-graphite);
}

.mk-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-dialog__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 18px 24px;
  border-top: 1px solid #f1e9da;
  background: #faf5ec;
}

.mk-dialog__hint {
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-dialog__actions {
  margin-left: auto;
  display: flex;
  gap: 10px;
}

.mk-dialog--sheet {
  .mk-dialog__body {
    padding: 18px 20px;
  }

  .mk-dialog__footer {
    padding: 14px 20px 18px;
  }

  .mk-dialog__actions {
    flex: 1 1 100%;

    > :deep(.q-btn) {
      flex: 1 1 0;
    }
  }
}
</style>
