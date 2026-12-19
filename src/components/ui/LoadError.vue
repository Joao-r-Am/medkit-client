<template>
  <!-- Falha ao carregar uma lista: mensagem curta e "Tentar de novo". -->
  <div class="mk-load-error" role="alert" data-test="load-error">
    <q-icon name="sym_o_error" size="28px" />
    <p>{{ message }}</p>
    <q-btn
      class="mk-btn-secondary"
      label="Tentar de novo"
      data-test="load-error-retry"
      @click="emit('retry')"
    />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "LoadError" });

withDefaults(defineProps<{ message?: string }>(), {
  message: "Não foi possível carregar os dados."
});

const emit = defineEmits<{ retry: [] }>();
</script>

<style scoped lang="scss">
.mk-load-error {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 48px 16px;
  color: var(--mk-tile);

  p {
    margin: 0;
    color: var(--mk-graphite);
  }
}
</style>
