<template>
  <ul class="mk-auth-benefits">
    <li v-for="item in items" :key="item">
      <span class="mk-auth-benefits__check" aria-hidden="true">
        <q-icon name="sym_o_check" size="16px" />
      </span>
      {{ item }}
    </li>
  </ul>
</template>

<script setup lang="ts">
defineOptions({ name: "AuthBenefits" });

defineProps<{ items: string[] }>();
</script>

<style scoped lang="scss">
.mk-auth-benefits {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 14px;

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 15px;
    color: #fbf6ec;
  }
}

.mk-auth-benefits__check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 999px;
  background: var(--mk-shell-active);
  color: var(--mk-amber-dot);
  flex: none;
}
</style>
