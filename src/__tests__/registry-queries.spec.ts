import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  patientsGetList: vi.fn(),
  professionalsGetList: vi.fn(),
  proceduresGetList: vi.fn(),
  examsGetList: vi.fn(),
  selectsGetAll: vi.fn()
}));

vi.mock("@/services/index", async () => {
  const { convertPage, convertList } =
    await import("@/__tests__/helpers/service-shape");
  const shape =
    await vi.importActual<typeof import("@/utils/api-shape")>(
      "@/utils/api-shape"
    );
  return {
    default: {
      patients: {
        getList: convertPage(mocks.patientsGetList, shape.toPatient)
      },
      professionals: {
        getList: convertPage(mocks.professionalsGetList, shape.toProfessional)
      },
      procedures: {
        getList: convertPage(mocks.proceduresGetList, shape.toProcedure)
      },
      exams: { getList: convertPage(mocks.examsGetList, shape.toExam) },
      selects: {
        getAll: convertList(mocks.selectsGetAll, record =>
          shape.withSnakeKeys(record)
        )
      }
    }
  };
});

import {
  clearCache,
  invalidate,
  loadExamsPage,
  loadPatients,
  loadProcedures,
  loadProfessionals
} from "@/services/queries";
import { formatDateOnly } from "@/utils/date";
import { isPlatformRoot } from "@/utils/roles";
import { matchesSearch, normalizeSearch } from "@/utils/text";

function page(count: number, lastPage: number, offset = 0) {
  return {
    data: Array.from({ length: count }, (_, index) => ({
      id: `r${offset + index}`,
      birthDate: "1990-01-01",
      durationMinutes: 30
    })),
    meta: { lastPage, total: 250 }
  };
}

const byPage = ({ page: number }: { page: number }) =>
  Promise.resolve(
    number < 3 ? page(100, 3, (number - 1) * 100) : page(50, 3, 200)
  );

describe("loaders de cadastro", () => {
  beforeEach(() => {
    clearCache();
    vi.clearAllMocks();
  });

  it("pacientes: percorre as páginas (antes vinham só 20) e acrescenta snake_case", async () => {
    mocks.patientsGetList.mockImplementation(byPage);

    const result = await loadPatients();

    expect(result.items).toHaveLength(250);
    expect(result.truncated).toBe(false);
    expect(mocks.patientsGetList).toHaveBeenCalledWith({ page: 1, limit: 100 });
    expect(result.items[0]).toMatchObject({
      birthDate: "1990-01-01",
      birth_date: "1990-01-01"
    });
  });

  it("profissionais e procedimentos também passam de 100", async () => {
    mocks.professionalsGetList.mockImplementation(byPage);
    mocks.proceduresGetList.mockImplementation(byPage);

    expect((await loadProfessionals()).items).toHaveLength(250);
    const procedures = await loadProcedures();
    expect(procedures.items).toHaveLength(250);
    expect(procedures.items[0]).toMatchObject({ duration_minutes: 30 });
  });

  it("invalidate('patients') descarta a lista em cache", async () => {
    mocks.patientsGetList.mockResolvedValue(page(1, 1));

    await loadPatients();
    await loadPatients();
    expect(mocks.patientsGetList).toHaveBeenCalledTimes(1);

    invalidate("patients");
    await loadPatients();
    expect(mocks.patientsGetList).toHaveBeenCalledTimes(2);
  });

  it("exames sem busca: uma página do servidor com o total", async () => {
    mocks.examsGetList.mockResolvedValue({
      data: [{ id: "e1", preparationInstructions: "Jejum" }],
      meta: { total: 5321, lastPage: 533 }
    });

    const result = await loadExamsPage({ page: 3, limit: 10, search: "" });

    expect(mocks.examsGetList).toHaveBeenCalledWith({ page: 3, limit: 10 });
    expect(result.total).toBe(5321);
    expect(result.items[0]).toMatchObject({
      preparation_instructions: "Jejum"
    });
  });

  it("exames com busca: usa o /selects (nome ou código) e não tem total", async () => {
    mocks.selectsGetAll.mockResolvedValue([{ id: "e1", name: "Ultrassom" }]);

    const result = await loadExamsPage({
      page: 4,
      limit: 10,
      search: " ultra "
    });

    expect(mocks.examsGetList).not.toHaveBeenCalled();
    expect(mocks.selectsGetAll).toHaveBeenCalledWith({
      resource: "exams",
      q: "ultra",
      order: "name",
      page: 1,
      limit: 100
    });
    expect(result).toEqual({
      items: [{ id: "e1", name: "Ultrassom" }],
      total: null
    });
  });
});

describe("utilitários dos cadastros", () => {
  it("busca ignora acento e caixa, e compara só dígitos em documentos", () => {
    expect(normalizeSearch("  Ângela ")).toBe("angela");
    expect(normalizeSearch({ toString: () => "x" })).toBe("");
    expect(matchesSearch("ANGELA", ["Ângela Souza"])).toBe(true);
    expect(matchesSearch("123.456", ["12345678901"])).toBe(true);
    expect(matchesSearch("(11) 98765", ["11987654321"])).toBe(true);
    expect(matchesSearch("12", ["91234"])).toBe(true);
    expect(matchesSearch("bruno", ["Ana", null, undefined])).toBe(false);
    expect(matchesSearch("", ["qualquer"])).toBe(true);
  });

  it("data de nascimento não muda de dia por causa do fuso", () => {
    expect(formatDateOnly("1988-03-13")).toBe("13/03/1988");
    expect(formatDateOnly("1988-03-13T00:00:00.000+00:00")).toBe("13/03/1988");
    expect(formatDateOnly(null)).toBe("-");
  });

  it("root da plataforma é accessType 0 (camelCase ou snake_case)", () => {
    expect(isPlatformRoot({ accessType: 0 })).toBe(true);
    expect(isPlatformRoot({ access_type: "0" })).toBe(true);
    expect(isPlatformRoot({ accessType: 1 })).toBe(false);
    expect(isPlatformRoot({ accessType: null })).toBe(false);
    expect(isPlatformRoot({})).toBe(false);
    expect(isPlatformRoot(null)).toBe(false);
  });
});
