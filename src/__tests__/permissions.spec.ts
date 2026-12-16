import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppLayout from "@/components/layout/AppLayout.vue";
import PatientsPage from "@/pages/patients.vue";
import ExamsPage from "@/pages/registrations/exams.vue";
import ProfessionalsPage from "@/pages/registrations/professionals.vue";
import ProceduresPage from "@/pages/registrations/procedures.vue";

const { canMock } = vi.hoisted(() => ({ canMock: vi.fn() }));

vi.mock("@/stores/clinic", () => ({
  useClinicStore: () => ({
    can: canMock,
    state: { activeContext: { clinic: { clinic_name: "Clínica X" } } },
    $reset: vi.fn()
  })
}));

vi.mock("@/components/modals/ModalUserEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalExamEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalProcedureEdit.vue", () => ({
  default: { template: "<div />" }
}));
vi.mock("@/components/modals/ModalProfessionalEdit.vue", () => ({
  default: { template: "<div />" }
}));

vi.mock("@/services/queries", () => ({
  prefetchRoute: vi.fn().mockResolvedValue(undefined),
  invalidate: vi.fn(),
  isStaleError: vi.fn().mockReturnValue(false),
  loadPatients: vi.fn().mockResolvedValue([]),
  loadExams: vi.fn().mockResolvedValue([]),
  loadProcedures: vi.fn().mockResolvedValue([]),
  loadProfessionals: vi.fn().mockResolvedValue([])
}));

const AppLayoutStub = { template: "<div><slot /></div>", props: ["title"] };

const AppTableStub = {
  template: `<div><slot name="body-cell-actions" :props="{ row: { id: 'r1', name: 'Item' } }" /></div>`,
  props: ["rows", "columns", "loading"]
};

const RegistrationsListStub = {
  template: `<div><slot name="header-actions" /><slot name="body-cell-actions" :props="{ row: { id: 'r1', name: 'Item' } }" /></div>`,
  props: ["title", "icon", "columns", "emptyMessage", "fetchData"]
};

const pageStubs = {
  AppLayout: AppLayoutStub,
  AppTable: AppTableStub,
  RegistrationsList: RegistrationsListStub
};

async function mountPages() {
  const pages = [
    mount(PatientsPage, { global: { stubs: pageStubs } }),
    mount(ExamsPage, { global: { stubs: pageStubs } }),
    mount(ProceduresPage, { global: { stubs: pageStubs } }),
    mount(ProfessionalsPage, { global: { stubs: pageStubs } })
  ] as const;
  await flushPromises();
  return pages;
}

describe("permissões na UI", () => {
  beforeEach(() => {
    canMock.mockReset();
  });

  it("Mostra no menu apenas os cadastros permitidos", () => {
    canMock.mockImplementation(code =>
      ["appointments.read", "patients.read", "procedures.read"].includes(code)
    );

    const wrapper = mount(AppLayout, {
      global: { stubs: { QExpansionItem: { template: "<div><slot /></div>" } } }
    });

    expect(wrapper.text()).toContain("Agendamentos");
    expect(wrapper.text()).toContain("Pacientes");
    expect(wrapper.text()).toContain("Procedimentos");
    expect(wrapper.text()).not.toContain("Exames");
    expect(wrapper.text()).not.toContain("Equipe");
    wrapper.unmount();
  });

  it("Esconde as seções do menu sem permissão de leitura", () => {
    canMock.mockReturnValue(false);

    const wrapper = mount(AppLayout, {
      global: { stubs: { QExpansionItem: { template: "<div><slot /></div>" } } }
    });

    expect(wrapper.text()).not.toContain("Agendamentos");
    expect(wrapper.text()).not.toContain("Pacientes");
    expect(wrapper.text()).not.toContain("Cadastros");
    expect(wrapper.text()).not.toContain("Equipe");
    expect(wrapper.text()).toContain("Home");
    wrapper.unmount();
  });

  it("Mostra criar/editar quando a permissão de escrita existe", async () => {
    canMock.mockImplementation(code => code.endsWith(".write"));

    const pages = await mountPages();
    const [patients, exams, procedures, professionals] = pages;

    expect(patients.find('[data-test="create-patient"]').exists()).toBe(true);
    expect(patients.find('[data-test="edit-patient"]').exists()).toBe(true);
    expect(exams.find('[data-test="create-exam"]').exists()).toBe(true);
    expect(exams.find('[data-test="edit-exam"]').exists()).toBe(true);
    expect(procedures.find('[data-test="create-procedure"]').exists()).toBe(
      true
    );
    expect(procedures.find('[data-test="edit-procedure"]').exists()).toBe(true);
    expect(
      professionals.find('[data-test="create-professional"]').exists()
    ).toBe(true);
    expect(professionals.find('[data-test="edit-professional"]').exists()).toBe(
      true
    );

    pages.forEach(page => page.unmount());
  });

  it("Esconde criar/editar sem a permissão de escrita", async () => {
    canMock.mockReturnValue(false);

    const pages = await mountPages();
    const [patients, exams, procedures, professionals] = pages;

    expect(patients.find('[data-test="create-patient"]').exists()).toBe(false);
    expect(patients.find('[data-test="edit-patient"]').exists()).toBe(false);
    expect(exams.find('[data-test="create-exam"]').exists()).toBe(true);
    expect(exams.find('[data-test="edit-exam"]').exists()).toBe(true);
    expect(procedures.find('[data-test="create-procedure"]').exists()).toBe(
      false
    );
    expect(procedures.find('[data-test="edit-procedure"]').exists()).toBe(
      false
    );
    expect(
      professionals.find('[data-test="create-professional"]').exists()
    ).toBe(false);
    expect(professionals.find('[data-test="edit-professional"]').exists()).toBe(
      false
    );

    pages.forEach(page => page.unmount());
  });
});
