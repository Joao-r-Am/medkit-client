import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import FilterDoctor from "@/components/filters/FilterDoctor.vue";
import AppTable from "@/components/tables/AppTable.vue";
import { notify } from "@/services/clinic-lifecycle";

const QSelectStub = {
  props: ["modelValue", "options", "optionLabel", "optionValue", "multiple"],
  emits: ["filter", "update:modelValue"],
  template: `
    <div>
      <button data-test="filter" @click="$emit('filter', 'ana', cb => cb())">filtrar</button>
      <span v-for="option in options" :key="option.id">{{ option.name }}</span>
    </div>
  `
};

const QTableStub = {
  props: ["rows", "columns", "loading", "pagination"],
  template: '<div><slot name="header" /></div>'
};

describe("limpeza de estado local na troca de clínica", () => {
  it("FilterDoctor limpa o needle", async () => {
    const wrapper = mount(FilterDoctor, {
      props: {
        professionals: [
          { id: "p1", name: "Ana" },
          { id: "p2", name: "Bruno" }
        ]
      },
      global: { stubs: { QSelect: QSelectStub } }
    });

    await wrapper.find('[data-test="filter"]').trigger("click");
    expect(wrapper.text()).toContain("Ana");
    expect(wrapper.text()).not.toContain("Bruno");

    notify();
    await flushPromises();

    expect(wrapper.text()).toContain("Ana");
    expect(wrapper.text()).toContain("Bruno");
    wrapper.unmount();
  });

  it("AppTable volta para a paginação inicial", async () => {
    const wrapper = mount(AppTable, {
      props: { rows: [], columns: [] },
      global: {
        stubs: {
          QTable: QTableStub,
          AppSkeletonTable: { template: "<div />" }
        }
      }
    });

    type Pagination = { page: number; rowsPerPage: number };
    function current(): Pagination {
      const exposed = (
        wrapper.vm as unknown as {
          pagination: Pagination | { value: Pagination };
        }
      ).pagination;
      return "value" in exposed ? exposed.value : exposed;
    }

    current().page = 5;
    current().rowsPerPage = 25;

    notify();
    await flushPromises();

    expect(current().page).toBe(1);
    expect(current().rowsPerPage).toBe(10);
    wrapper.unmount();
  });
});
