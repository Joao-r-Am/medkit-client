import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import type { QTableColumn } from "quasar";
import type { Component } from "vue";
import AppTableComponent from "@/components/tables/AppTable.vue";

// Componente genérico: o `mount` não infere o tipo da linha.
const AppTable = AppTableComponent as Component;

/*
 * O `q-table`/`q-skeleton` não resolvem neste ambiente (o setup mocka o
 * módulo `quasar`), então viram elementos nativos. O que se testa aqui é a
 * alternância skeleton ↔ tabela e a herança da classe da página para a raiz.
 */
type Row = { id: string; name?: string };

const columns: QTableColumn<Row>[] = [
  { name: "name", label: "Nome", field: "name", align: "left" },
  { name: "actions", label: "", field: "id", align: "right" }
];
const noRows: Row[] = [];

function mountTable(loading: boolean) {
  return mount(AppTable, {
    attrs: { class: "col app-table-frame" },
    props: { rows: noRows, columns, loading }
  });
}

describe("AppTable — skeleton de carregamento", () => {
  it("com loading mostra o skeleton no lugar da tabela", () => {
    const wrapper = mountTable(true);

    const skeleton = wrapper.find(".app-skeleton-table");
    expect(skeleton.exists()).toBe(true);
    expect(skeleton.attributes("style") ?? "").not.toContain("display: none");
    // 6 linhas padrão, uma por coluna no header — espelha a AppTable real.
    expect(wrapper.findAll(".app-skeleton-table__row")).toHaveLength(6);
    expect(
      wrapper.findAll(".app-skeleton-table__header .app-skeleton-table__cell")
    ).toHaveLength(2);

    const table = wrapper.find("q-table");
    expect(table.exists()).toBe(true);
    expect(table.attributes("style")).toContain("display: none");

    wrapper.unmount();
  });

  it("sem loading revela a tabela e esconde o skeleton", () => {
    const wrapper = mountTable(false);

    expect(wrapper.find(".app-skeleton-table").attributes("style")).toContain(
      "display: none"
    );
    expect(wrapper.find("q-table").attributes("style") ?? "").not.toContain(
      "display: none"
    );

    wrapper.unmount();
  });

  it("a classe da página (col app-table-frame) chega na raiz", () => {
    const wrapper = mountTable(true);

    expect(wrapper.classes()).toContain("app-table-swap");
    expect(wrapper.classes()).toContain("col");
    expect(wrapper.classes()).toContain("app-table-frame");

    wrapper.unmount();
  });
});

describe("AppTable — paginação no servidor", () => {
  /** q-table mínimo: expõe a paginação recebida e o rodapé da AppTable. */
  const QTableStub = {
    name: "QTable",
    props: ["pagination", "rows"],
    emits: ["request", "update:pagination"],
    template: `<div data-test="q-table" :data-rows-number="pagination.rowsNumber">
      <slot name="bottom" :is-first-page="pagination.page === 1" :is-last-page="false" />
    </div>`
  };

  const rows = Array.from({ length: 10 }, (_, index) => ({ id: `e${index}` }));

  function mountServerTable(total: number | undefined) {
    return mount(AppTable, {
      props: { rows, columns, loading: false, total },
      global: { components: { QTable: QTableStub } }
    });
  }

  it("com total, o rótulo usa o total do servidor", () => {
    const wrapper = mountServerTable(5000);

    expect(wrapper.find(".app-table__range").text()).toBe(
      "Mostrando 1–10 de 5.000"
    );
    expect(wrapper.find('[data-test="q-table"]').attributes()).toHaveProperty(
      "data-rows-number",
      "5000"
    );
    wrapper.unmount();
  });

  it("trocar de página emite request e atualiza o rótulo", async () => {
    const wrapper = mountServerTable(5000);

    wrapper.findComponent({ name: "QTable" }).vm.$emit("request", {
      pagination: { sortBy: null, descending: false, page: 2, rowsPerPage: 10 }
    });
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("request")).toEqual([
      [{ page: 2, rowsPerPage: 10 }]
    ]);
    expect(wrapper.find(".app-table__range").text()).toBe(
      "Mostrando 11–20 de 5.000"
    );
    wrapper.unmount();
  });

  it("sem total continua paginando localmente", () => {
    const wrapper = mountServerTable(undefined);

    expect(wrapper.find(".app-table__range").text()).toBe(
      "Mostrando 1–10 de 10"
    );
    expect(
      wrapper.find('[data-test="q-table"]').attributes("data-rows-number")
    ).toBeUndefined();
    wrapper.unmount();
  });
});
