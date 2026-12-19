<template>
  <div
    class="mk-mini-month"
    :class="{ 'mk-mini-month--touch': touch }"
    data-test="mini-month"
  >
    <div class="mk-mini-month__head">
      <span class="mk-mini-month__label">{{ monthLabel }}</span>
      <q-btn
        flat
        round
        dense
        icon="sym_o_chevron_left"
        aria-label="Mês anterior"
        data-test="mini-prev"
        @click="shiftMonth(-1)"
      />
      <q-btn
        flat
        round
        dense
        icon="sym_o_chevron_right"
        aria-label="Próximo mês"
        data-test="mini-next"
        @click="shiftMonth(1)"
      />
    </div>

    <div class="mk-mini-month__grid">
      <span
        v-for="weekday in WEEKDAYS"
        :key="weekday.key"
        class="mk-mini-month__weekday"
        :title="weekday.long"
        aria-hidden="true"
      >
        {{ weekday.short }}
      </span>

      <button
        v-for="day in days"
        :key="day.key"
        type="button"
        class="mk-mini-month__day"
        :class="{
          'mk-mini-month__day--other': !day.inMonth,
          'mk-mini-month__day--today': day.isToday,
          'mk-mini-month__day--selected': day.key === selectedKey,
          'mk-mini-month__day--in-range': day.inRange,
          'mk-mini-month__day--range-start': day.rangeStart,
          'mk-mini-month__day--range-end': day.rangeEnd
        }"
        :aria-label="dayLabel(day.date)"
        :aria-current="day.isToday ? 'date' : undefined"
        :aria-pressed="day.key === selectedKey"
        :data-test="`mini-day-${day.key}`"
        @click="emit('select', day.date)"
      >
        <span class="mk-mini-month__number">{{ day.date.getDate() }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { toDateKey } from "@/utils/date";

defineOptions({ name: "MiniMonth" });

/*
 * Mês em miniatura para navegar pela agenda (como o do Google Agenda):
 * semana começando na segunda, seis linhas fixas, hoje em destaque e o
 * período visível no calendário marcado em faixa.
 */

const props = withDefaults(
  defineProps<{
    /** Dia em foco no calendário. */
    selected: Date;
    /** Período visível (fim exclusivo) para marcar em faixa; null não marca. */
    range?: { start: Date; end: Date } | null;
    /** Células de 44px (celular); no desktop ficam compactas. */
    touch?: boolean;
  }>(),
  { range: null, touch: false }
);

const emit = defineEmits<{ select: [date: Date] }>();

const WEEKDAYS = [
  { key: "seg", short: "S", long: "segunda" },
  { key: "ter", short: "T", long: "terça" },
  { key: "qua", short: "Q", long: "quarta" },
  { key: "qui", short: "Q", long: "quinta" },
  { key: "sex", short: "S", long: "sexta" },
  { key: "sab", short: "S", long: "sábado" },
  { key: "dom", short: "D", long: "domingo" }
];

function firstOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

const shownMonth = ref(firstOfMonth(props.selected));

// O calendário mudou de dia: o mini mês acompanha (se for outro mês).
watch(
  () => props.selected,
  selected => {
    const month = firstOfMonth(selected);
    if (month.getTime() !== shownMonth.value.getTime()) {
      shownMonth.value = month;
    }
  }
);

function shiftMonth(step: number) {
  const month = shownMonth.value;
  shownMonth.value = new Date(month.getFullYear(), month.getMonth() + step, 1);
}

const monthLabel = computed(() => {
  const label = shownMonth.value.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric"
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
});

const selectedKey = computed(() => toDateKey(props.selected));

const days = computed(() => {
  const month = shownMonth.value;
  // Segunda-feira da semana do dia 1 (getDay: domingo = 0).
  const offset = (month.getDay() + 6) % 7;
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - offset);
  const todayKey = toDateKey(new Date());
  const rangeStart = props.range?.start.getTime();
  const rangeEnd = props.range?.end.getTime();

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + index
    );
    const time = date.getTime();
    const inRange =
      rangeStart !== undefined &&
      rangeEnd !== undefined &&
      time >= rangeStart &&
      time < rangeEnd;
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return {
      date,
      key: toDateKey(date),
      inMonth: date.getMonth() === month.getMonth(),
      isToday: toDateKey(date) === todayKey,
      inRange,
      rangeStart: inRange && (index % 7 === 0 || time === rangeStart),
      rangeEnd:
        inRange && (index % 7 === 6 || next.getTime() >= (rangeEnd ?? 0))
    };
  });
});

function dayLabel(date: Date): string {
  return date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}
</script>

<style scoped lang="scss">
.mk-mini-month {
  --mini-cell: 32px;
  width: calc(var(--mini-cell) * 7);
  font-variant-numeric: tabular-nums;

  &--touch {
    --mini-cell: 44px;
  }
}

.mk-mini-month__head {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-bottom: 6px;
  color: var(--mk-graphite);
}

.mk-mini-month__label {
  flex: 1;
  padding-left: 6px;
  font-size: 14px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-mini-month__grid {
  display: grid;
  grid-template-columns: repeat(7, var(--mini-cell));
  row-gap: 2px;
}

.mk-mini-month__weekday {
  display: grid;
  place-items: center;
  height: 24px;
  font-size: 11px;
  font-weight: 700;
  color: var(--mk-muted);
}

.mk-mini-month__day {
  display: grid;
  place-items: center;
  height: var(--mini-cell);
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 12px;
  color: var(--mk-ink);
  cursor: pointer;

  // Faixa do período visível (semana) em areia, com pontas arredondadas.
  &--in-range {
    background: var(--mk-sand);
  }

  &--range-start {
    border-top-left-radius: 999px;
    border-bottom-left-radius: 999px;
  }

  &--range-end {
    border-top-right-radius: 999px;
    border-bottom-right-radius: 999px;
  }

  &--other {
    color: #a89888;
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: -2px;
    border-radius: 999px;
  }
}

.mk-mini-month__number {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;

  .mk-mini-month__day:hover & {
    background: #221a150f;
  }

  .mk-mini-month__day--selected & {
    background: var(--mk-sage-soft);
    color: var(--mk-sage-dark);
    font-weight: 700;
  }

  .mk-mini-month__day--today & {
    background: var(--mk-sage);
    color: #fff;
    font-weight: 700;
  }
}
</style>
