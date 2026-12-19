import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Os services são a fronteira com a API: recebem o JSON em camelCase do Lucid
 * e entregam as interfaces do front (snake_case, status em maiúsculas).
 */
const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn()
}));

vi.mock("@/services/http", () => ({ default: http }));

import appointments from "@/services/appointments";
import auth from "@/services/auth";
import patients from "@/services/patients";
import professionals from "@/services/professionals";

/** Resposta resolvida do axios com o `request` que o `buildError` lê. */
function response<T>(data: T) {
  return { data, request: { status: 200, statusText: "OK" } };
}

const meta = { total: 1, perPage: 100, currentPage: 1, lastPage: 1 };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("services de cadastro", () => {
  it("pacientes: a página vem em snake_case, com o meta do paginador", async () => {
    http.get.mockResolvedValue(
      response({
        data: [
          {
            id: "p1",
            name: "Ana",
            document: "52998224725",
            birthDate: "1990-04-02",
            createdAt: "2026-12-01T10:00:00.000Z"
          }
        ],
        meta
      })
    );

    const page = await patients.getList({ page: 2, limit: 50 });

    expect(http.get).toHaveBeenCalledWith("/patients", {
      params: { page: 2, limit: 50 }
    });
    expect(page.meta).toEqual(meta);
    expect(page.data[0]).toMatchObject({
      id: "p1",
      birth_date: "1990-04-02",
      created_at: "2026-12-01T10:00:00.000Z"
    });
  });

  it("profissionais: o detalhe do modal vem em snake_case", async () => {
    http.get.mockResolvedValue(
      response({
        id: "pr1",
        name: "Dra. Ana",
        document: "123",
        registrationNumber: "CRM 1234",
        birthDate: null
      })
    );

    const { data, error } = await professionals.getById("pr1");

    expect(http.get).toHaveBeenCalledWith("/professionals/pr1");
    expect(error).toBeNull();
    expect(data.registration_number).toBe("CRM 1234");
    expect(data.birth_date).toBeNull();
  });
});

describe("services/appointments", () => {
  it("normaliza o status legado e as relações do preload", async () => {
    http.get.mockResolvedValue(
      response({
        data: [
          {
            id: "a1",
            patientId: "p1",
            professionalId: "pr1",
            startTime: "2026-12-21T13:00:00.000Z",
            endTime: "2026-12-21T13:30:00.000Z",
            status: "no_show",
            isBlocked: false,
            patient: { id: "p1", name: "Ana", birthDate: "1990-04-02" },
            exam: null
          }
        ],
        meta
      })
    );

    const page = await appointments.getList({ dateFrom: "x", dateTo: "y" });
    const [appointment] = page.data;

    expect(appointment).toMatchObject({
      start_time: "2026-12-21T13:00:00.000Z",
      professional_id: "pr1",
      status: "NO_SHOW",
      is_blocked: false,
      exam: null
    });
    expect(appointment?.patient?.birth_date).toBe("1990-04-02");
  });

  it("criar devolve o registro que a API manda direto no corpo", async () => {
    http.post.mockResolvedValue(
      response({ id: "a2", status: "SCHEDULED", startTime: "t" })
    );

    const created = await appointments.create({
      patient_id: "p1",
      professional_id: "pr1",
      start_time: "t",
      end_time: "u",
      status: "SCHEDULED"
    });

    expect(created).toMatchObject({ id: "a2", start_time: "t" });
  });
});

describe("services/auth", () => {
  it("login entrega o usuário em snake_case junto do token", async () => {
    http.post.mockResolvedValue(
      response({
        id: "u1",
        name: "João",
        accessType: 0,
        especialtyArea: "clinic",
        createdAt: "2026-01-01T00:00:00.000Z",
        token: "jwt"
      })
    );

    const { data, error } = await auth.login({
      identificator: "joao@medkit.com",
      password: "segredo"
    });

    expect(error).toBeNull();
    expect(data.data).toMatchObject({
      token: "jwt",
      access_type: 0,
      especialty_area: "clinic",
      created_at: "2026-01-01T00:00:00.000Z"
    });
  });
});
