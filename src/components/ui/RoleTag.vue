<template>
  <span class="mk-role-tag">{{ roleLabel(role) }}</span>
</template>

<script setup lang="ts">
import { roleLabel } from "@/utils/roles";

defineOptions({ name: "RoleTag" });

defineProps<{
  /** Nome do papel (owner, admin, operator, professional ou personalizado). */
  role: string;
}>();
</script>

<style scoped lang="scss">
.mk-role-tag {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--mk-field);
  color: var(--mk-graphite);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
</style>
