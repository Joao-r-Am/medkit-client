import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SelectField from "@/components/fields/SelectField.vue";
import { notify } from "@/services/clinic-lifecycle";

const { getAll } = vi.hoisted(() => ({ getAll: vi.fn() }));

vi.mock("@/services", () => ({
  default: { selects: { getAll } }
}));

const QSelectStub = {
  props: ["modelValue", "options", "optionLabel", "optionValue", "loading"],
  emits: ["update:modelValue", "filter", "popup-show", "clear"],
  template: `
    <div>
      <button data-test="open" @click="$emit('popup-show')">abrir</button>
      <button data-test="empty-filter" @click="$emit('filter', '', () => {})">filtro vazio</button>
      <button data-test="type" @click="$emit('filter', 'hem', () => {})">digitar</button>
      <button data-test="clear" @click="$emit('clear')">limpar</button>
      <span v-for="option in options" :key="option.id">{{ option.name }}</span>
    </div>
  `
};

let activeWrapper: { unmount: () => void } | null = null;

async function mountSelect(filterParams = { professionalId: "p1" }) {
  // Sem desmontar o campo anterior, o lifecycle acumularia inscritos e um
  // notify dispararia buscas de testes já encerrados.
  activeWrapper?.unmount();
  const wrapper = mount(SelectField, {
    props: { options: [], resource: "exams", filterParams },
    global: { stubs: { QSelect: QSelectStub } }
  });
  activeWrapper = wrapper;
  await flushPromises();
  return wrapper;
}

function setClinic(clinicId: string) {
  localStorage.setItem(
    "clinic",
    JSON.stringify({ membership_id: `m-${clinicId}`, clinic_id: clinicId })
  );
}

describe("components/fields/SelectField", () => {
  beforeEach(() => {
    getAll.mockReset();
    getAll.mockResolvedValue([{ id: "i1", name: "Todos os exames" }]);
    setClinic("A");
  });

  it("busca inicial ao abrir e ignora o filtro vazio interno do Quasar", async () => {
    const wrapper = await mountSelect();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(1);
    expect(getAll).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: "exams",
        q: undefined,
        order: "recent",
        limit: 20,
        professionalId: "p1"
      })
    );

    await wrapper.find('[data-test="empty-filter"]').trigger("click");
    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(1);
  });

  it("mantém o resultado digitado mesmo após um filtro vazio", async () => {
    getAll.mockImplementation(async (params: { q?: string }) => [
      params.q
        ? { id: "f1", name: "Hemograma filtrado" }
        : { id: "i1", name: "Todos os exames" }
    ]);
    const wrapper = await mountSelect();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    await wrapper.find('[data-test="type"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(2);
    expect(getAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: "hem", order: "name", limit: 20 })
    );

    await wrapper.find('[data-test="empty-filter"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain("Hemograma filtrado");
    expect(wrapper.text()).not.toContain("Todos os exames");
  });

  it("restaura a listagem inicial do cache ao reabrir", async () => {
    getAll.mockImplementation(async (params: { q?: string }) => [
      params.q
        ? { id: "f1", name: "Hemograma filtrado" }
        : { id: "i1", name: "Todos os exames" }
    ]);
    const wrapper = await mountSelect();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    await wrapper.find('[data-test="type"]').trigger("click");
    await flushPromises();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain("Todos os exames");
    expect(wrapper.text()).not.toContain("Hemograma filtrado");
  });

  it("faz a busca inicial automaticamente ao trocar os filtros", async () => {
    getAll.mockImplementation(async (params: { professionalId?: string }) => [
      {
        id: "e1",
        name: params.professionalId === "p2" ? "Novo Exame" : "Hemograma"
      }
    ]);
    const wrapper = await mountSelect();

    await wrapper.setProps({ filterParams: { professionalId: "p2" } } as never);
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(1);
    expect(getAll).toHaveBeenCalledWith(
      expect.objectContaining({ order: "recent", professionalId: "p2" })
    );
    expect(wrapper.text()).toContain("Novo Exame");
  });

  it("reusa a listagem inicial depois de limpar com o x", async () => {
    const wrapper = await mountSelect();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    await wrapper.find('[data-test="clear"]').trigger("click");
    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(1);
  });

  it("refaz a busca ao trocar de clínica com os mesmos filtros", async () => {
    getAll.mockImplementation(async () => [
      {
        id: "i1",
        name: localStorage.getItem("clinic")?.includes('"B"')
          ? "Exame da B"
          : "Exame da A"
      }
    ]);
    const wrapper = await mountSelect();

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Exame da A");

    setClinic("B");
    notify();
    await flushPromises();

    expect(getAll).toHaveBeenCalledTimes(2);
    expect(getAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ resource: "exams", professionalId: "p1" })
    );
    expect(wrapper.text()).toContain("Exame da B");
    expect(wrapper.text()).not.toContain("Exame da A");

    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();
    expect(getAll).toHaveBeenCalledTimes(2);
  });

  it("descarta resposta lenta da clínica A depois de notify", async () => {
    let resolveOld!: (value: { id: string; name: string }[]) => void;
    getAll
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveOld = resolve;
          })
      )
      .mockResolvedValue([{ id: "i2", name: "Exame da B" }]);

    const wrapper = await mountSelect();
    await wrapper.find('[data-test="open"]').trigger("click");
    await flushPromises();

    setClinic("B");
    notify();
    await flushPromises();

    resolveOld!([{ id: "i1", name: "Exame da A" }]);
    await flushPromises();

    expect(wrapper.text()).toContain("Exame da B");
    expect(wrapper.text()).not.toContain("Exame da A");
  });

  it("desinscreve do lifecycle ao desmontar", async () => {
    const wrapper = await mountSelect();
    wrapper.unmount();

    notify();
    await flushPromises();

    expect(getAll).not.toHaveBeenCalled();
  });
});
