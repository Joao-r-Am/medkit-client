import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("quasar", () => ({
  useQuasar: () => ({ notify: vi.fn(), screen: { width: 1280 } })
}));

import type { Component } from "vue";
import WeeklyAgendaComponent from "@/components/weekly/WeeklyAgenda.vue";

// Tipo genérico: as props com defineModel confundem a inferência do oxlint.
const WeeklyAgenda = WeeklyAgendaComponent as Component;

const stubs = {
  QBtn: {
    props: ["label"],
    emits: ["click"],
    template: "<button @click=\"$emit('click')\">{{ label }}</button>"
  },
  QTooltip: { template: "<span />" }
};

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).toISOString();

describe("WeeklyAgenda", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 10, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("título da semana e atendimentos sem os cancelados", () => {
    const wrapper = mount(WeeklyAgenda, {
      props: {
        appointments: [
          {
            id: "a",
            startTime: at(14, 9),
            endTime: at(14, 10),
            status: "SCHEDULED"
          },
          {
            id: "b",
            startTime: at(15, 9),
            endTime: at(15, 10),
            status: "cancelled"
          }
        ]
      },
      global: { stubs }
    });

    expect(wrapper.find(".weekly-agenda__title").text()).toBe(
      "14 – 20 de dezembro"
    );
    expect(wrapper.find('[data-test="week-count"]').text()).toBe(
      "1 atendimento na semana"
    );
    expect(wrapper.emitted("weekChange")![0]![0]).toMatchObject({
      from: new Date(2026, 11, 14)
    });
  });

  it("grade das 08 às 21, ampliada se houver atendimento antes", async () => {
    const wrapper = mount(WeeklyAgenda, {
      props: { appointments: [] },
      global: { stubs }
    });
    const labels = () =>
      wrapper.findAll(".weekly-agenda__time-label").map(label => label.text());

    expect(labels()[0]).toBe("08:00");
    expect(labels().at(-1)).toBe("21:00");

    await wrapper.setProps({
      appointments: [{ id: "a", startTime: at(15, 6, 30), endTime: at(15, 7) }]
    });
    expect(labels()[0]).toBe("06:00");
  });

  it("sem permissão de escrita, clicar na grade não cria", async () => {
    const wrapper = mount(WeeklyAgenda, {
      props: { appointments: [], canWrite: false },
      global: { stubs }
    });

    await wrapper.find(".weekly-agenda__day-column").trigger("click");
    expect(wrapper.emitted("create")).toBeUndefined();
  });
});
