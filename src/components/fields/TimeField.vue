<template>
  <q-input
    v-bind="$attrs"
    :model-value="text"
    :label="label"
    outlined
    dense
    mask="##:##"
    inputmode="numeric"
    placeholder="00:00"
    lazy-rules
    :rules="allRules"
    :error="error ? true : undefined"
    :error-message="error"
    @update:model-value="onTyped"
  >
    <template #append>
      <q-icon name="schedule" class="cursor-pointer">
        <q-popup-proxy cover transition-show="scale" transition-hide="scale">
          <q-time
            :model-value="timeValue"
            mask="HH:mm"
            format24h
            now-btn
            @update:model-value="onTimeChange"
          />
        </q-popup-proxy>
      </q-icon>
    </template>
  </q-input>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

/*
 * Hora digitada (00:00) ou escolhida no relógio. O texto fica local enquanto
 * está incompleto; o v-model (Date) só recebe a hora quando ela é válida e
 * fica vazio no meio da digitação, para não salvar um horário antigo.
 */
defineOptions({ name: "TimeField", inheritAttrs: false });

type Rule = (value: unknown) => true | string | Promise<true | string>;

const props = withDefaults(
  defineProps<{
    label?: string;
    error?: string;
    /** Regras do formulário; rodam depois da checagem do formato 00:00. */
    rules?: Rule[];
  }>(),
  { rules: () => [] }
);

const model = defineModel<Date | undefined>();

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function format(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

const timeValue = computed(() => (model.value ? format(model.value) : ""));

const text = ref(timeValue.value);

// Mudança de fora (horário livre escolhido, edição carregada, relógio):
// mostra a hora nova. Com o model vazio, só limpa o campo se o texto era uma
// hora completa: no meio da digitação ("09:") o texto continua.
watch(model, value => {
  if (value) {
    text.value = format(value);
  } else if (TIME_PATTERN.test(text.value)) {
    text.value = "";
  }
});

function formatRule(value: unknown): true | string {
  const typed = String(value ?? "");
  if (!typed || TIME_PATTERN.test(typed)) return true;
  return "Use o formato 00:00 (até 23:59)";
}

const allRules = computed<Rule[]>(() => [formatRule, ...props.rules]);

function setTime(hours: number, minutes: number) {
  const base = model.value ? new Date(model.value) : new Date();
  base.setHours(hours, minutes, 0, 0);
  model.value = base;
}

function onTyped(value: string | number | null) {
  text.value = String(value ?? "");
  const match = TIME_PATTERN.exec(text.value);
  if (match) {
    setTime(Number(match[1]), Number(match[2]));
  } else if (model.value !== undefined) {
    model.value = undefined;
  }
}

function onTimeChange(value: string | null) {
  const match = TIME_PATTERN.exec(value ?? "");
  if (!match) {
    model.value = undefined;
    return;
  }
  setTime(Number(match[1]), Number(match[2]));
}
</script>
