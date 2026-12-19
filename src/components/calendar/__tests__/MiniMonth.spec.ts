import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import MiniMonth from "@/components/calendar/MiniMonth.vue";
import { toDateKey } from "@/utils/date";

const stubs = {
  QBtn: {
    props: ["ariaLabel"],
    emits: ["click"],
    template:
      '<button type="button" :aria-label="ariaLabel" @click="$emit(\'click\')" />'
  }
};

function mountMini(props: Record<string, unknown>) {
  return mount(MiniMonth, {
    props: { selected: new Date(2026, 11, 16), ...props },
    global: { stubs }
  });
}

function day(wrapper: ReturnType<typeof mountMini>, date: Date) {
  return wrapper.find(`[data-test="mini-day-${toDateKey(date)}"]`);
}

describe("MiniMonth", () => {
  it("mostra o mês do dia em foco em 6 semanas começando na segunda", () => {
    const wrapper = mountMini({});

    expect(wrapper.text()).toContain("Dezembro de 2026");
    const days = wrapper.findAll(".mk-mini-month__day");
    expect(days).toHaveLength(42);
    // 1º de dezembro de 2026 é terça: a grade abre na segunda, 30 de novembro.
    expect(days[0]!.attributes("data-test")).toBe("mini-day-2026-11-30");
    expect(days[0]!.classes()).toContain("mk-mini-month__day--other");
    expect(
      day(wrapper, new Date(2026, 11, 16)).attributes("aria-pressed")
    ).toBe("true");
  });

  it("marca a semana visível em faixa com as pontas", () => {
    const wrapper = mountMini({
      range: { start: new Date(2026, 11, 14), end: new Date(2026, 11, 21) }
    });

    const inRange = wrapper.findAll(".mk-mini-month__day--in-range");
    expect(inRange).toHaveLength(7);
    expect(day(wrapper, new Date(2026, 11, 14)).classes()).toContain(
      "mk-mini-month__day--range-start"
    );
    expect(day(wrapper, new Date(2026, 11, 20)).classes()).toContain(
      "mk-mini-month__day--range-end"
    );
    expect(day(wrapper, new Date(2026, 11, 21)).classes()).not.toContain(
      "mk-mini-month__day--in-range"
    );
  });

  it("clicar num dia emite select com a data", async () => {
    const wrapper = mountMini({});

    await day(wrapper, new Date(2026, 11, 8)).trigger("click");
    expect(wrapper.emitted("select")).toEqual([[new Date(2026, 11, 8)]]);
  });

  it("‹ › trocam o mês sem mudar o dia em foco", async () => {
    const wrapper = mountMini({});

    await wrapper.find('[data-test="mini-next"]').trigger("click");
    expect(wrapper.text()).toContain("Janeiro de 2027");
    await wrapper.find('[data-test="mini-prev"]').trigger("click");
    await wrapper.find('[data-test="mini-prev"]').trigger("click");
    expect(wrapper.text()).toContain("Novembro de 2026");
    expect(wrapper.emitted("select")).toBeUndefined();
  });

  it("acompanha o calendário quando o dia em foco vai para outro mês", async () => {
    const wrapper = mountMini({});

    // oxlint não infere as props de componentes .vue no setProps.
    await wrapper.setProps({ selected: new Date(2027, 1, 3) } as never);
    expect(wrapper.text()).toContain("Fevereiro de 2027");
  });
});
