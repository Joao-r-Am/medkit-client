<template>
  <span
    class="mk-avatar"
    :class="[`mk-avatar--${variant}`, `mk-avatar--${shape}`]"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${fontSize}px`,
      ...(color ? { boxShadow: `inset 0 0 0 2px ${color}` } : {})
    }"
    aria-hidden="true"
  >
    {{ initials }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";

defineOptions({ name: "AvatarInitials" });

const props = withDefaults(
  defineProps<{
    name?: string | null;
    size?: number;
    /** sand: pessoas nas listas; shell: usuário logado (no menu escuro); sage: clínica. */
    variant?: "sand" | "shell" | "sage";
    /** Quantas letras mostrar (1 para o usuário, 2 para listas). */
    letters?: 1 | 2;
    /** round: pessoas; square: clínicas. */
    shape?: "round" | "square";
    /** Anel com a cor da pessoa (ex.: cor do profissional na agenda). */
    color?: string | undefined;
  }>(),
  { name: "", size: 36, variant: "sand", letters: 2, shape: "round" }
);

const initials = computed(() => {
  const words = (props.name ?? "")
    .replace(/^(dr|dra)\.?\s+/i, "")
    .split(/[\s@._-]+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  if (props.letters === 1 || words.length === 1) {
    return words[0]!.slice(0, props.letters).toUpperCase();
  }
  return `${words[0]![0]}${words[words.length - 1]![0]}`.toUpperCase();
});

const fontSize = computed(() => Math.round(props.size * 0.38));
</script>

<style scoped lang="scss">
.mk-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  letter-spacing: 0.02em;

  &--round {
    border-radius: 999px;
  }

  &--square {
    border-radius: 10px;
  }

  &--sand {
    background: #f1e9da;
    color: var(--mk-graphite);
  }

  &--shell {
    background: var(--mk-sage);
    color: #fff;
  }

  &--sage {
    background: var(--mk-sage-soft);
    color: var(--mk-sage-dark);
  }
}
</style>
