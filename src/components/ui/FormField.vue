<template>
  <!--
    Rótulo acima do campo (padrão do redesign). O campo Quasar vai no slot,
    sem `label` próprio, com `outlined` e o mesmo `for`/`id`:

      <FormField label="CPF" required for="pa-doc">
        <q-input id="pa-doc" v-model="cpf" outlined … />
      </FormField>
  -->
  <div class="mk-form-field">
    <label v-if="label" class="mk-form-field__label" :for="props.for">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
      <span v-if="optional" class="mk-form-field__optional">(opcional)</span>
    </label>
    <slot />
    <span v-if="hint" class="mk-form-field__hint">{{ hint }}</span>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "FormField" });

const props = defineProps<{
  label?: string;
  for?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
}>();
</script>

<style scoped lang="scss">
.mk-form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;

  // Sem o espaço reservado de mensagem quando não há erro
  :deep(.q-field--with-bottom) {
    padding-bottom: 0;
  }

  :deep(.q-field--error) {
    padding-bottom: 20px;
  }
}

.mk-form-field__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--mk-graphite);
}

.mk-form-field__optional {
  margin-left: 4px;
  font-weight: 400;
  color: var(--mk-muted);
}

.mk-form-field__hint {
  font-size: 12px;
  color: var(--mk-muted);
}
</style>
