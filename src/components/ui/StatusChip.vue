<template>
  <span
    class="mk-status-chip"
    :style="{ background: tone.bg, color: tone.text }"
  >
    <span class="mk-status-chip__dot" :style="{ background: tone.dot }" />
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { statusLabel, statusTone } from "@/utils/appointment-utils";

defineOptions({ name: "StatusChip" });

const props = defineProps<{
  /** Status do agendamento (SCHEDULED, CONFIRMED, COMPLETED, CANCELLED). */
  status: string;
  /** Rótulo alternativo; por padrão usa o rótulo pt-BR do status. */
  label?: string;
}>();

const tone = computed(() => statusTone(props.status));
const label = computed(() => props.label ?? statusLabel(props.status));
</script>

<style scoped lang="scss">
.mk-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.mk-status-chip__dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex: none;
}
</style>
