import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  currentUser: {} as Record<string, unknown>,
  dialog: vi.fn(),
  onOk: vi.fn(),
  invalidate: vi.fn(),
  loadPatients: vi.fn(),
  loadProfessionals: vi.fn(),
  loadProcedures: vi.fn(),
  loadAllScheduleSlots: vi.fn(),
  loadExamsPage: vi.fn()
}));

vi.mock("quasar", () => ({
  useQuasar: () => ({
    dialog: mocks.dialog,
    notify: vi.fn(),
    screen: { width: 1280 }
  })
}));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    state: { activeContext: { clinic_id: "c1" } },
    can: (code: string) => mocks.permissions.includes(code),
    $reset: vi.fn()
  })
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({ state: { currentUser: mocks.currentUser } })
}));

vi.mock("@/services", () => ({
  default: {
    patients: { destroy: vi.fn() },
    professionals: { destroy: vi.fn() },
    procedures: { destroy: vi.fn() },
    exams: { destroy: vi.fn() }
  }
}));

vi.mock("@/services/queries", async importOriginal => {
  const actual = await importOriginal<typeof import("@/services/queries")>();
  return {
    ...actual,
    invalidate: mocks.invalidate,
    loadPatients: mocks.loadPatients,
    loadProfessionals: mocks.loadProfessionals,
    loadProcedures: mocks.loadProcedures,
    loadAllScheduleSlots: mocks.loadAllScheduleSlots,
    loadExamsPage: mocks.loadExamsPage
  };
});

vi.mock("@/utils/confirm", () => ({ confirmDelete: vi.fn() }));

vi.mock("@/components/layout/AppLayout.vue", () => ({
  default: { template: "<div><slot /></div>", props: ["title", "fit"] }
}));
vi.mock("@/components/modals/ModalUserEdit.vue", () => ({
  default: { name: "ModalUserEdit" }
}));
vi.mock("@/components/modals/ModalProfessionalEdit.vue", () => ({
  default: { name: "ModalProfessionalEdit" }
}));
vi.mock("@/components/modals/ModalProcedureEdit.vue", () => ({
  default: { name: "ModalProcedureEdit" }
}));
vi.mock("@/components/modals/ModalExamEdit.vue", () => ({
  default: { name: "ModalExamEdit" }
}));

/** Tabela mínima: uma linha por registro, células pelos slots `cell-*`. */
vi.mock("@/components/tables/AppTable.vue", () => ({
  default: {
    name: "AppTable",
    props: ["rows", "columns", "loading", "total", "noDataLabel"],
    emits: ["request"],
    template: `
      <div data-test="table" :data-total="total">
        <p v-if="!rows.length" data-test="no-data">{{ noDataLabel }}</p>
        <div v-for="row in rows" :key="row.id" class="table-row">
          <span v-for="col in columns" :key="col.name" :class="'cell-' + col.name">
            <slot :name="'cell-' + col.name" :row="row">{{
              typeof col.field === 'function' ? col.field(row) : row[col.field]
            }}</slot>
          </span>
        </div>
      </div>`
  }
}));

const stubs = {
  QBtn: {
    props: ["label"],
    emits: ["click"],
    template: "<button @click=\"$emit('click')\">{{ label }}<slot /></button>"
  },
  QInput: {
    props: ["modelValue"],
    emits: ["update:model-value"],
    template:
      '<input data-test="search" :value="modelValue" @input="$emit(\'update:model-value\', $event.target.value)" />'
  },
  QSelect: {
    name: "QSelect",
    props: ["modelValue", "options"],
    emits: ["update:model-value"],
    template: "<div />"
  },
  QIcon: { template: "<i />" },
  QTooltip: { template: "<span />" }
};

type Wrapper = ReturnType<typeof mount>;

const rowTexts = (wrapper: Wrapper, cell = "name") =>
  wrapper.findAll(`.table-row .cell-${cell}`).map(node => node.text());

async function search(wrapper: Wrapper, term: string) {
  await wrapper.find('[data-test="search"]').setValue(term);
  await flushPromises();
}

async function clickChip(wrapper: Wrapper, label: string) {
  const chip = wrapper.findAll("button.mk-chip").find(b => b.text() === label);
  expect(chip, `chip ${label}`).toBeDefined();
  await chip!.trigger("click");
  await flushPromises();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = [];
  for (const key of Object.keys(mocks.currentUser)) {
    delete mocks.currentUser[key];
  }
  mocks.dialog.mockReturnValue({ onOk: mocks.onOk });
});

describe("pages/patients", () => {
  const thisWeek = new Date();
  const PATIENTS = [
    {
      id: "p1",
      name: "Bruno Lima",
      document: "12345678901",
      phone: "11987654321",
      email: "bruno@x.com",
      birth_date: "1988-03-13T00:00:00.000+00:00",
      created_at: thisWeek.toISOString()
    },
    {
      id: "p2",
      name: "Ângela Souza",
      document: "98765432100",
      phone: "",
      email: "angela@x.com",
      birth_date: null,
      created_at: "2020-01-01T10:00:00.000Z"
    }
  ];

  async function mountPatients() {
    mocks.loadPatients.mockResolvedValue({ items: PATIENTS, truncated: false });
    const { default: Page } = await import("@/pages/patients.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();
    return wrapper;
  }

  it("mostra o total, os novos da semana e as células formatadas", async () => {
    const wrapper = await mountPatients();

    expect(wrapper.text()).toContain("2 cadastrados · 1 novo nesta semana");
    expect(rowTexts(wrapper, "phone")).toEqual(["(11) 98765-4321", "—"]);
    expect(rowTexts(wrapper, "document")[0]).toBe("123.456.789-01");
    // data de nascimento sem fuso: continua dia 13
    expect(rowTexts(wrapper, "birth_date")).toEqual(["13/03/1988", "—"]);
  });

  it("busca sem acento e por CPF com ou sem máscara", async () => {
    const wrapper = await mountPatients();

    await search(wrapper, "angela");
    expect(rowTexts(wrapper)).toEqual([
      expect.stringContaining("Ângela Souza")
    ]);

    await search(wrapper, "123.456");
    expect(rowTexts(wrapper)).toEqual([expect.stringContaining("Bruno Lima")]);

    await search(wrapper, "ninguém");
    expect(wrapper.find('[data-test="no-data"]').text()).toBe(
      "Nenhum paciente com essa busca."
    );
  });

  it("ordena por nome (A–Z) sem perder os acentos", async () => {
    const wrapper = await mountPatients();
    expect(rowTexts(wrapper)[0]).toContain("Bruno Lima");

    await clickChip(wrapper, "Nome (A–Z)");

    expect(rowTexts(wrapper)[0]).toContain("Ângela Souza");
  });

  it("sem permissão de escrita esconde Novo paciente e as ações", async () => {
    const wrapper = await mountPatients();

    expect(wrapper.find('[data-test="create-patient"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="edit-patient"]').exists()).toBe(false);
  });

  it("salvar no modal invalida o cache e recarrega a lista", async () => {
    mocks.permissions = ["patients.write"];
    const wrapper = await mountPatients();

    await wrapper.find('[data-test="create-patient"]').trigger("click");
    expect(mocks.dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        componentProps: { title: "Novo paciente" }
      })
    );

    mocks.onOk.mock.calls[0]![0]();
    await flushPromises();

    expect(mocks.invalidate).toHaveBeenCalledWith("patients");
    expect(mocks.loadPatients).toHaveBeenCalledTimes(2);
  });

  it("erro ao carregar mostra Tentar de novo, que recarrega", async () => {
    mocks.loadPatients.mockRejectedValueOnce(new Error("falhou"));
    const { default: Page } = await import("@/pages/patients.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();

    expect(wrapper.find('[data-test="load-error"]').exists()).toBe(true);

    mocks.loadPatients.mockResolvedValue({ items: PATIENTS, truncated: false });
    await wrapper.find('[data-test="load-error-retry"]').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-test="load-error"]').exists()).toBe(false);
    expect(rowTexts(wrapper)).toHaveLength(2);
  });

  it("avisa quando a lista foi truncada", async () => {
    mocks.loadPatients.mockResolvedValue({ items: PATIENTS, truncated: true });
    const { default: Page } = await import("@/pages/patients.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();

    expect(wrapper.find('[data-test="list-truncated"]').exists()).toBe(true);
  });
});

describe("pages/registrations/professionals", () => {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
  const lastYear = "2025-01-10T10:00:00.000Z";
  const PROFESSIONALS = [
    { id: "d1", name: "Dra. Helena", specialty: "Ortopedia", email: "h@x.com" },
    { id: "d2", name: "Dr. André", specialty: "Pediatria", email: "a@x.com" },
    { id: "d3", name: "Dr. Caio", specialty: "Ortopedia", email: "c@x.com" }
  ];

  async function mountProfessionals() {
    mocks.loadProfessionals.mockResolvedValue({
      items: PROFESSIONALS,
      truncated: false
    });
    mocks.loadAllScheduleSlots.mockResolvedValue({
      items: [
        { id: "s1", professional_id: "d1", start_time: tomorrow },
        { id: "s2", professional_id: "d2", start_time: lastYear }
      ],
      truncated: false
    });
    const { default: Page } =
      await import("@/pages/registrations/professionals.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();
    return wrapper;
  }

  it("agenda ativa só para quem tem horário de hoje em diante", async () => {
    const wrapper = await mountProfessionals();

    expect(wrapper.text()).toContain("3 cadastrados nesta clínica");
    expect(rowTexts(wrapper, "agenda")).toEqual([
      "Agenda ativa",
      "Sem agenda",
      "Sem agenda"
    ]);
  });

  it("filtra por agenda e por especialidade", async () => {
    const wrapper = await mountProfessionals();

    await clickChip(wrapper, "Sem agenda");
    expect(rowTexts(wrapper)).toEqual([
      expect.stringContaining("Dr. André"),
      expect.stringContaining("Dr. Caio")
    ]);

    const select = wrapper.findComponent({ name: "QSelect" });
    expect(select.props("options")).toEqual([
      { label: "Ortopedia", value: "Ortopedia" },
      { label: "Pediatria", value: "Pediatria" }
    ]);
    select.vm.$emit("update:model-value", "Ortopedia");
    await flushPromises();

    expect(rowTexts(wrapper)).toEqual([expect.stringContaining("Dr. Caio")]);
  });
});

describe("pages/registrations/procedures", () => {
  it("formata a duração e filtra os sem duração", async () => {
    mocks.loadProcedures.mockResolvedValue({
      items: [
        { id: "x1", name: "Consulta", duration_minutes: 30 },
        { id: "x2", name: "Retorno", duration_minutes: null }
      ],
      truncated: false
    });
    const { default: Page } =
      await import("@/pages/registrations/procedures.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();

    expect(rowTexts(wrapper, "duration_minutes")).toEqual(["30 min", "—"]);

    await clickChip(wrapper, "Sem duração definida");

    expect(rowTexts(wrapper)).toEqual(["Retorno"]);
  });
});

describe("pages/registrations/exams", () => {
  const EXAMS = [{ id: "e1", code: "40901220", name: "Ultrassom" }];

  async function mountExams() {
    mocks.loadExamsPage.mockResolvedValue({ items: EXAMS, total: 5000 });
    const { default: Page } = await import("@/pages/registrations/exams.vue");
    const wrapper = mount(Page, { global: { stubs } });
    await flushPromises();
    return wrapper;
  }

  it("pagina no servidor: total na tabela e troca de página pede a página", async () => {
    const wrapper = await mountExams();

    expect(mocks.loadExamsPage).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      search: ""
    });
    expect(wrapper.text()).toContain("5.000 exames no catálogo · base TUSS");
    expect(wrapper.find('[data-test="table"]').attributes("data-total")).toBe(
      "5000"
    );

    wrapper
      .findComponent({ name: "AppTable" })
      .vm.$emit("request", { page: 2, rowsPerPage: 25 });
    await flushPromises();

    expect(mocks.loadExamsPage).toHaveBeenLastCalledWith({
      page: 2,
      limit: 25,
      search: ""
    });
  });

  it("busca volta à página 1 e pagina localmente (sem total)", async () => {
    const wrapper = await mountExams();
    mocks.loadExamsPage.mockResolvedValue({ items: EXAMS, total: null });

    await search(wrapper, "ultra");

    expect(mocks.loadExamsPage).toHaveBeenLastCalledWith({
      page: 1,
      limit: 10,
      search: "ultra"
    });
    expect(wrapper.text()).toContain("1 resultado");
    expect(
      wrapper.find('[data-test="table"]').attributes("data-total")
    ).toBeUndefined();

    // trocar de página na busca não pede nada ao servidor
    const calls = mocks.loadExamsPage.mock.calls.length;
    wrapper
      .findComponent({ name: "AppTable" })
      .vm.$emit("request", { page: 2, rowsPerPage: 10 });
    await flushPromises();
    expect(mocks.loadExamsPage).toHaveBeenCalledTimes(calls);
  });

  it("quem não é root só vê o exame, em modo leitura", async () => {
    mocks.permissions = ["exams.read", "exams.write"];
    const wrapper = await mountExams();

    expect(wrapper.find('[data-test="create-exam"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="exams-readonly"]').exists()).toBe(true);

    await wrapper.find('[data-test="view-exam"]').trigger("click");

    expect(mocks.dialog).toHaveBeenCalledWith(
      expect.objectContaining({
        componentProps: {
          title: "Ultrassom",
          exam_id: "e1",
          readonly: true
        }
      })
    );
  });

  it("o root cria e edita exames", async () => {
    mocks.currentUser.accessType = 0;
    const wrapper = await mountExams();

    expect(wrapper.find('[data-test="create-exam"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="edit-exam"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="exams-readonly"]').exists()).toBe(false);
  });
});
