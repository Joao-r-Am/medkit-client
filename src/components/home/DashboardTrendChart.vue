<template>
  <section class="mk-home-card mk-surface" aria-labelledby="dash-trend-title">
    <header class="mk-dash-trend__head">
      <div class="mk-dash-trend__titles">
        <h2 id="dash-trend-title" class="mk-home-card__title">
          Agendamentos por {{ monthly ? "mês" : "dia" }}
        </h2>
        <span class="mk-dash-caption">{{ caption }}</span>
      </div>
      <div class="mk-dash-trend__total">
        <span class="mk-dash-caption">Total no período</span>
        <q-skeleton v-if="loading" type="text" width="90px" />
        <strong v-else class="mk-num">{{ formatNumber(total) }}</strong>
      </div>
    </header>

    <q-skeleton v-if="loading" type="rect" height="240px" />
    <div v-else-if="total === 0" class="mk-home-empty">
      <q-icon name="sym_o_bar_chart" size="36px" />
      <p>Nenhum agendamento neste período.</p>
    </div>
    <VueApexCharts
      v-else
      type="bar"
      height="240"
      :options="options"
      :series="series"
      data-test="dash-trend-chart"
    />
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import VueApexCharts from "vue3-apexcharts";
import type { ApexOptions } from "apexcharts";
import { baseChartOptions, CHART_COLORS } from "@/utils/chart-theme";
import { formatNumber, type TrendBucket } from "@/utils/dashboard";
import { plural } from "@/utils/format";

defineOptions({ name: "DashboardTrendChart" });

const props = defineProps<{
  buckets: TrendBucket[];
  monthly: boolean;
  caption: string;
  loading: boolean;
}>();

const total = computed(() =>
  props.buckets.reduce((sum, bucket) => sum + bucket.count, 0)
);

const series = computed(() => [
  { name: "Agendamentos", data: props.buckets.map(bucket => bucket.count) }
]);

const options = computed<ApexOptions>(() => {
  const base = baseChartOptions();
  const dense = props.buckets.length > 20;
  return {
    ...base,
    chart: { ...base.chart, type: "bar" },
    colors: [CHART_COLORS.sage],
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderRadiusApplication: "end",
        columnWidth: dense ? "72%" : "48%"
      }
    },
    states: {
      ...base.states,
      hover: { filter: { type: "darken" } }
    },
    xaxis: {
      categories: props.buckets.map(bucket => bucket.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { rotate: 0, hideOverlappingLabels: false, trim: false },
      tooltip: { enabled: false }
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      tickAmount: 4,
      labels: { formatter: value => formatNumber(Math.round(value)) }
    },
    tooltip: {
      ...base.tooltip,
      x: {
        formatter: (_value, opts) =>
          props.buckets[opts?.dataPointIndex ?? -1]?.title ?? ""
      },
      y: {
        title: { formatter: () => "" },
        formatter: value => plural(value ?? 0, "agendamento", "agendamentos")
      },
      marker: { show: false }
    }
  };
});
</script>

<style scoped lang="scss">
@use "./home-card";

.mk-dash-trend__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
}

.mk-dash-trend__titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-dash-trend__total {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;

  strong {
    font-size: 20px;
    font-weight: 700;
    color: var(--mk-ink);
  }
}
</style>
