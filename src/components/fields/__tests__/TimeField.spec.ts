import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import type { Component } from "vue";
import TimeFieldComponent from "@/components/fields/TimeField.vue";

// oxlint não infere as props do defineModel em .vue (ver WeeklyAgenda.spec).
const TimeField = TimeFieldComponent as Component;

/** q-input mínimo: expõe valor, regras e erro, e devolve o texto digitado. */
const QInputStub = {
  name: "QInput",
  props: ["modelValue", "rules", "error", "mask"],
  emits: ["update:model-value"],
  template:
    '<input :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" /><slot name="append" />'
};

const global = {
  stubs: {
    QInput: QInputStub,
    QIcon: { template: "<i><slot /></i>" },
    QPopupProxy: { template: "<div><slot /></div>" },
    QTime: {
      name: "QTime",
      props: ["modelValue"],
      emits: ["update:model-value"],
      template: "<div />"
    }
  }
};

function mountField(props: Record<string, unknown> = {}) {
  return mount(TimeField, { props, global });
}

const lastModel = (wrapper: ReturnType<typeof mountField>) =>
  wrapper.emitted("update:modelValue")?.at(-1)?.[0] as Date | undefined;

describe("TimeField", () => {
  it("digitar 09:30 vira a hora no v-model", async () => {
    const wrapper = mountField();

    await wrapper.find("input").setValue("09:30");

    const value = lastModel(wrapper);
    expect(value).toBeInstanceOf(Date);
    expect(value!.getHours()).toBe(9);
    expect(value!.getMinutes()).toBe(30);
  });

  it("no meio da digitação o v-model fica vazio e o texto continua", async () => {
    const start = new Date(2026, 11, 14, 8, 0);
    const wrapper = mountField({ modelValue: start });
    expect(wrapper.find("input").element.value).toBe("08:00");

    await wrapper.find("input").setValue("09:");
    expect(lastModel(wrapper)).toBeUndefined();
    await wrapper.setProps({ modelValue: undefined });

    expect(wrapper.find("input").element.value).toBe("09:");
  });

  it("valida o formato antes das regras do formulário", () => {
    const required = (value: unknown) => (value ? true : "Informe o horário");
    const wrapper = mountField({ rules: [required] });
    const rules = wrapper.findComponent({ name: "QInput" }).props("rules") as ((
      value: unknown
    ) => true | string)[];

    expect(rules).toHaveLength(2);
    expect(rules[0]!("23:59")).toBe(true);
    expect(rules[0]!("00:00")).toBe(true);
    expect(rules[0]!("24:00")).toBe("Use o formato 00:00 (até 23:59)");
    expect(rules[0]!("09:7")).toBe("Use o formato 00:00 (até 23:59)");
    expect(rules[0]!("")).toBe(true);
    expect(rules[1]!("")).toBe("Informe o horário");
  });

  it("sem erro externo deixa as regras mostrarem o erro", () => {
    const wrapper = mountField();
    expect(wrapper.findComponent({ name: "QInput" }).props("error")).toBe(
      undefined
    );
  });

  it("hora vinda de fora (horário livre ou relógio) aparece no campo", async () => {
    const wrapper = mountField();

    await wrapper.setProps({ modelValue: new Date(2026, 11, 14, 14, 5) });
    expect(wrapper.find("input").element.value).toBe("14:05");

    wrapper
      .findComponent({ name: "QTime" })
      .vm.$emit("update:model-value", "07:45");
    const value = lastModel(wrapper);
    expect(value!.getHours()).toBe(7);
    expect(value!.getMinutes()).toBe(45);
  });
});
