<template>
  <!--
    Envolve um controle de recurso que ainda não tem endpoint na API: o
    conteúdo fica visível (mostra o que vem por aí), mas inerte e esmaecido,
    com o selo "Em breve" ao lado.
  -->
  <div class="mk-soon-feature" :class="{ 'mk-soon-feature--block': block }">
    <div class="mk-soon-feature__content" inert aria-disabled="true">
      <slot />
    </div>
    <SoonBadge :label="label" />
  </div>
</template>

<script setup lang="ts">
import SoonBadge from "@/components/ui/SoonBadge.vue";

defineOptions({ name: "SoonFeature" });

withDefaults(
  defineProps<{
    label?: string;
    /** Ocupa a linha toda (selo alinhado à direita) em vez de ficar inline. */
    block?: boolean;
  }>(),
  { label: "Em breve", block: false }
);
</script>

<style scoped lang="scss">
.mk-soon-feature {
  display: inline-flex;
  align-items: center;
  gap: 10px;

  &--block {
    display: flex;
    width: 100%;

    .mk-soon-feature__content {
      flex: 1 1 auto;
      min-width: 0;
    }
  }
}

.mk-soon-feature__content {
  opacity: 0.55;
  pointer-events: none;
  user-select: none;
}
</style>
