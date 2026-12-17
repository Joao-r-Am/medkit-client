import type { ApexOptions } from "apexcharts";

/*
 * Tema dos gráficos ApexCharts no redesign: fonte da interface, grade e
 * rótulos recessivos, sem barra de ferramentas e sem animação para quem pediu
 * movimento reduzido. Cada gráfico mescla estas opções com as suas.
 */

export const CHART_COLORS = {
  sage: "#3B6246",
  sageHover: "#223B2A",
  grid: "#F1E9DA",
  label: "#6F6056",
  ink: "#221A15",
  surface: "#FFFFFF",
  /** Rampa sequencial do heatmap (menos → mais). */
  ramp: ["#F1ECE2", "#D3E3D2", "#9DC19F", "#5E9567", "#2F6A42"]
} as const;

const FONT = '"Plus Jakarta Sans Variable", system-ui, sans-serif';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

export function baseChartOptions(): ApexOptions {
  return {
    chart: {
      fontFamily: FONT,
      foreColor: CHART_COLORS.label,
      toolbar: { show: false },
      zoom: { enabled: false },
      parentHeightOffset: 0,
      animations: { enabled: !prefersReducedMotion(), speed: 300 }
    },
    grid: {
      borderColor: CHART_COLORS.grid,
      padding: { left: 4, right: 4, top: 0, bottom: 0 }
    },
    dataLabels: { enabled: false },
    legend: { show: false },
    tooltip: { theme: "light", style: { fontFamily: FONT, fontSize: "13px" } },
    states: {
      active: { filter: { type: "none" } }
    }
  };
}
