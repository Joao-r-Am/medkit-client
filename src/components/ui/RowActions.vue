<template>
  <!--
    Ações de linha (editar / excluir) — padrão único das tabelas, da agenda
    do dia e dos cartões no celular. Os botões ficam sempre lado a lado.
  -->
  <div class="mk-row-actions">
    <q-btn
      v-if="canEdit"
      flat
      round
      dense
      size="sm"
      icon="fa-regular fa-pen-to-square"
      class="mk-row-action"
      :title="editLabel"
      :aria-label="itemLabel(editLabel)"
      :data-test="editTest"
      @click="emit('edit')"
    />
    <q-btn
      v-if="canRemove"
      flat
      round
      dense
      size="sm"
      icon="fa-regular fa-trash-can"
      class="mk-row-action mk-row-action--danger"
      :title="removeLabel"
      :aria-label="itemLabel(removeLabel)"
      :data-test="removeTest"
      @click="emit('remove')"
    />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "RowActions" });

const props = withDefaults(
  defineProps<{
    canEdit?: boolean;
    canRemove?: boolean;
    editLabel?: string;
    removeLabel?: string;
    /** Nome do registro, para o aria-label ("Editar Ana Ferreira"). */
    itemName?: string;
    editTest?: string;
    removeTest?: string;
  }>(),
  {
    canEdit: true,
    canRemove: true,
    editLabel: "Editar",
    removeLabel: "Excluir",
    itemName: ""
  }
);

const emit = defineEmits<{ edit: []; remove: [] }>();

function itemLabel(action: string): string {
  return props.itemName ? `${action} ${props.itemName}` : action;
}
</script>

<style scoped lang="scss">
.mk-row-actions {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  white-space: nowrap;
}

.mk-row-action {
  color: #9e9e9e;
  transition: color 0.15s;

  &:hover {
    color: var(--mk-sage);
  }

  // Excluir é sempre vermelho (telha, a cor de destrutivo do design)
  &--danger,
  &--danger:hover {
    color: var(--mk-tile);
  }

  &--danger:hover {
    background: var(--mk-tile-soft);
  }
}
</style>
