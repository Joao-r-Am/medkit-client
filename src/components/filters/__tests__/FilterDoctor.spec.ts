import { mount } from "@vue/test-utils";
import type { Component } from "vue";
import { describe, expect, it } from "vitest";
import FilterDoctorComponent from "@/components/filters/FilterDoctor.vue";
import { professionalColor } from "@/utils/appointment-utils";

const FilterDoctor = FilterDoctorComponent as Component;

// O QSelect real só desenha as opções com o menu aberto: o stub desenha os
// slots direto, com o escopo que o Quasar passa.
const stubs = {
  QSelect: {
    props: ["modelValue", "options"],
    template: `
      <div>
        <template v-for="(opt, index) in options" :key="opt.id">
          <slot name="option" :opt="opt" :item-props="{}" :index="index" />
        </template>
        <template v-for="(id, index) in modelValue" :key="'sel-' + id">
          <slot
            name="selected-item"
            :opt="options.find(o => o.id === id)"
            :index="index"
            :tabindex="0"
            :remove-at-index="() => {}"
          />
        </template>
      </div>`
  },
  QItem: { template: '<div v-bind="$attrs"><slot /></div>' },
  QItemSection: { template: "<div><slot /></div>" },
  QChip: { template: '<span v-bind="$attrs"><slot /></span>' }
};

// UUIDs, como na API: a cor sai dos primeiros dígitos hexadecimais
const ANA = "3b6246aa-0000-4000-8000-000000000001";
const BRUNO = "a33b28bb-0000-4000-8000-000000000002";

const PROFESSIONALS = [
  { id: ANA, name: "Dra. Ana" },
  { id: BRUNO, name: "Dr. Bruno" }
];

const styleOf = (element: {
  attributes: (name: string) => string | undefined;
}) => (element.attributes("style") ?? "").toLowerCase();

describe("FilterDoctor", () => {
  it("cada opção traz a cor do profissional", () => {
    const wrapper = mount(FilterDoctor, {
      props: { professionals: PROFESSIONALS, modelValue: [] },
      global: { stubs }
    });

    const options = wrapper.findAll('[data-test="doctor-option"]');
    expect(options.map(option => option.text())).toEqual([
      "Dra. Ana",
      "Dr. Bruno"
    ]);
    expect(professionalColor(ANA)).not.toBe(professionalColor(BRUNO));
    expect(styleOf(options[0]!.find(".filter-doctor__swatch"))).toContain(
      professionalColor(ANA).toLowerCase()
    );
    expect(styleOf(options[1]!.find(".filter-doctor__swatch"))).toContain(
      professionalColor(BRUNO).toLowerCase()
    );
  });

  it("os escolhidos aparecem com a mesma cor", () => {
    const wrapper = mount(FilterDoctor, {
      props: { professionals: PROFESSIONALS, modelValue: [ANA] },
      global: { stubs }
    });

    const chip = wrapper.find('[data-test="doctor-chip"]');
    expect(chip.text()).toBe("Dra. Ana");
    expect(styleOf(chip.find(".filter-doctor__swatch"))).toContain(
      professionalColor(ANA).toLowerCase()
    );
  });
});
