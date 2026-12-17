<template>
  <section class="mk-home-card mk-surface" aria-labelledby="dash-status-title">
    <div class="mk-dash-status__titles">
      <h2 id="dash-status-title" class="mk-home-card__title">
        Status dos agendamentos
      </h2>
      <span class="mk-dash-caption">{{ caption }}</span>
    </div>

    <div v-if="loading" class="mk-dash-status__body">
      <q-skeleton type="circle" size="180px" />
    </div>
    <div v-else-if="total === 0" class="mk-home-empty">
      <q-icon name="sym_o_donut_large" size="36px" />
      <p>Nenhum agendamento neste período.</p>
    </div>
    <div v-else class="mk-dash-status__body">
      <VueApexCharts
        type="donut"
        width="200"
        height="200"
        :options="options"
        :series="series"
        data-test="dash-status-chart"
      />
      <ul class="mk-dash-status__legend">
        <li v-for="slice in slices" :key="slice.status">
          <span
            class="mk-dash-status__swatch"
            :style="{ background: slice.color }"
          />
          <span class="mk-dash-status__label">{{ slice.label }}</span>
          <strong class="mk-num">{{ formatNumber(slice.count) }}</strong>
          <span class="mk-dash-status__pct mk-num">{{
            percent(slice.count)
          }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import VueApexCharts from "vue3-apexcharts";
import type { ApexOptions } from "apexcharts";
import { baseChartOptions, CHART_COLORS } from "@/utils/chart-theme";
import { formatNumber, type StatusSlice } from "@/utils/dashboard";
import { plural } from "@/utils/format";

defineOptions({ name: "DashboardStatusDonut" });

const props = defineProps<{
  slices: StatusSlice[];
  caption: string;
  loading: boolean;
}>();

const total = computed(() =>
  props.slices.reduce((sum, slice) => sum + slice.count, 0)
);

const series = computed(() => props.slices.map(slice => slice.count));

function percent(count: number) {
  return total.value ? `${Math.round((count / total.value) * 100)}%` : "0%";
}

const options = computed<ApexOptions>(() => {
  const base = baseChartOptions();
  return {
    ...base,
    chart: { ...base.chart, type: "donut" },
    labels: props.slices.map(slice => slice.label),
    colors: props.slices.map(slice => slice.color),
    // anel branco de 2px separa as fatias
    stroke: { width: 2, colors: [CHART_COLORS.surface] },
    plotOptions: {
      pie: {
        expandOnClick: false,
        donut: {
          size: "70%",
          labels: {
            show: true,
            name: { show: true, offsetY: 22, fontSize: "12px" },
            value: {
              show: true,
              offsetY: -12,
              fontSize: "26px",
              fontWeight: 700,
              color: CHART_COLORS.ink,
              formatter: value => formatNumber(Number(value))
            },
            total: {
              show: true,
              showAlways: true,
              label: "agendamentos",
              fontSize: "12px",
              fontWeight: 500,
              color: CHART_COLORS.label,
              formatter: () => formatNumber(total.value)
            }
          }
        }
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

.mk-dash-status__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-dash-status__body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.mk-dash-status__legend {
  flex: 1 1 170px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
  }

  strong {
    font-weight: 700;
    color: var(--mk-ink);
  }
}

.mk-dash-status__swatch {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.mk-dash-status__label {
  flex: 1 1 auto;
  color: var(--mk-graphite);
}

.mk-dash-status__pct {
  width: 40px;
  text-align: right;
  color: var(--mk-muted);
}
</style>
