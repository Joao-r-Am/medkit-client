<template>
  <!-- Célula de pessoa nas listas: avatar com iniciais, nome e uma linha de apoio. -->
  <span class="mk-identity">
    <AvatarInitials :name="name" :size="size" :color="color" />
    <span class="mk-identity__text">
      <strong class="mk-identity__name">{{ name || "—" }}</strong>
      <span v-if="detail" class="mk-identity__detail">{{ detail }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import AvatarInitials from "@/components/ui/AvatarInitials.vue";

defineOptions({ name: "IdentityCell" });

withDefaults(
  defineProps<{
    name?: string | null;
    detail?: string | null;
    color?: string | undefined;
    size?: number;
  }>(),
  { name: "", detail: "", color: undefined, size: 36 }
);
</script>

<style scoped lang="scss">
.mk-identity {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.mk-identity__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mk-identity__name {
  font-weight: 600;
  color: var(--mk-ink);
}

.mk-identity__detail {
  overflow: hidden;
  font-size: 13px;
  color: var(--mk-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
