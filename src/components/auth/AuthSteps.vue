<template>
  <ol class="mk-auth-steps">
    <li
      v-for="(step, index) in steps"
      :key="step.title"
      :class="{ 'mk-auth-steps__item--active': index === active }"
      :aria-current="index === active ? 'step' : undefined"
    >
      <span class="mk-auth-steps__number mk-num">{{ index + 1 }}</span>
      <span class="mk-auth-steps__text">
        <span class="mk-auth-steps__title">{{ step.title }}</span>
        <span class="mk-auth-steps__hint">{{ step.hint }}</span>
      </span>
    </li>
  </ol>
</template>

<script setup lang="ts">
defineOptions({ name: "AuthSteps" });

withDefaults(
  defineProps<{
    steps: { title: string; hint: string }[];
    active?: number;
  }>(),
  { active: 0 }
);
</script>

<style scoped lang="scss">
.mk-auth-steps {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 18px;

  li {
    display: flex;
    gap: 14px;
    align-items: flex-start;
    opacity: 0.7;
  }

  .mk-auth-steps__item--active {
    opacity: 1;

    .mk-auth-steps__number {
      background: var(--mk-sage);
      border-color: var(--mk-sage);
      color: #fff;
    }
  }
}

.mk-auth-steps__number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid #4a3c31;
  color: var(--mk-shell-text);
  font-size: 14px;
  font-weight: 700;
  flex: none;
}

.mk-auth-steps__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mk-auth-steps__title {
  font-size: 15px;
  font-weight: 600;
  color: #fbf6ec;
}

.mk-auth-steps__hint {
  font-size: 14px;
  color: var(--mk-shell-text);
}
</style>
