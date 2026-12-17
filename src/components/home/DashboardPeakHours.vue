<template>
  <section class="mk-home-card mk-surface" aria-labelledby="dash-peak-title">
    <div class="mk-dash-peak__titles">
      <h2 id="dash-peak-title" class="mk-home-card__title">Horários de pico</h2>
      <span class="mk-dash-caption">Agendamentos por dia da semana e hora</span>
    </div>

    <q-skeleton v-if="loading" type="rect" height="230px" />
    <div v-else-if="empty" class="mk-home-empty">
      <q-icon name="sym_o_schedule" size="36px" />
      <p>Sem agendamentos para mostrar os horários.</p>
    </div>
    <template v-else>
      <VueApexCharts
        type="heatmap"
        :height="height"
        :options="options"
        :series="series"
        data-test="dash-peak-chart"
      />
      <div class="mk-dash-peak__legend" aria-hidden="true">
        Menos
        <span
          v-for="color in CHART_COLORS.ramp"
          :key="color"
          :style="{ background: color }"
        />
        Mais
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import VueApexCharts from "vue3-apexcharts";
import type { ApexOptions } from "apexcharts";
import { baseChartOptions, CHART_COLORS } from "@/utils/chart-theme";
import type { HeatmapRow } from "@/utils/dashboard";
import { plural } from "@/utils/format";

defineOptions({ name: "DashboardPeakHours" });

const props = defineProps<{
  rows: HeatmapRow[];
  loading: boolean;
}>();

const max = computed(() =>
  Math.max(0, ...props.rows.flatMap(row => row.cells.map(cell => cell.count)))
);
const empty = computed(() => max.value === 0);

// O ApexCharts desenha a primeira série embaixo: inverte para Seg ficar no topo.
const series = computed(() =>
  [...props.rows].reverse().map(row => ({
    name: row.day,
    data: row.cells.map(cell => ({ x: `${cell.hour}h`, y: cell.count }))
  }))
);

const height = computed(() => props.rows.length * 30 + 40);

/** Faixas da rampa: zero fica no tom mais claro; o resto em quartis do máximo. */
const ranges = computed(() => {
  const top = Math.max(max.value, 4);
  const step = top / 4;
  const ramp = CHART_COLORS.ramp;
  return [
    { from: 0, to: 0, color: ramp[0] },
    { from: 0.5, to: step, color: ramp[1] },
    { from: step + 0.0001, to: step * 2, color: ramp[2] },
    { from: step * 2 + 0.0001, to: step * 3, color: ramp[3] },
    { from: step * 3 + 0.0001, to: top, color: ramp[4] }
  ];
});

const options = computed<ApexOptions>(() => {
  const base = baseChartOptions();
  return {
    ...base,
    chart: { ...base.chart, type: "heatmap" },
    stroke: { width: 3, colors: [CHART_COLORS.surface] },
    plotOptions: {
      heatmap: {
        radius: 5,
        enableShades: false,
        colorScale: { ranges: ranges.value }
      }
    },
    grid: { ...base.grid, show: false },
    xaxis: {
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
      labels: {
        formatter: value =>
          Number.parseInt(String(value)) % 2 === 0 ? String(value) : ""
      }
    },
    tooltip: {
      ...base.tooltip,
      y: {
        formatter: value => plural(value ?? 0, "agendamento", "agendamentos")
      }
    }
  };
});
</script>

<style scoped lang="scss">
@use "./home-card";

.mk-dash-peak__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-dash-peak__legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: auto;
  font-size: 12px;
  color: var(--mk-muted);

  span {
    width: 16px;
    height: 12px;
    border-radius: 3px;
  }
}
</style>
