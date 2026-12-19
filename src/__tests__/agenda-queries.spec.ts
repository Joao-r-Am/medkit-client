import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appointmentsGetList: vi.fn(),
  slotsGetPage: vi.fn(),
  professionalsGetList: vi.fn()
}));

/*
 * Os mocks devolvem o corpo cru da API (camelCase); o wrapper aplica a mesma
 * conversão que os services fazem, como no app.
 */
vi.mock("@/services/index", async () => {
  const { convertPage } = await import("@/__tests__/helpers/service-shape");
  const shape =
    await vi.importActual<typeof import("@/utils/api-shape")>(
      "@/utils/api-shape"
    );
  return {
    default: {
      appointments: {
        getList: convertPage(
          mocks.appointmentsGetList,
          shape.normalizeAppointment
        )
      },
      scheduleSlots: {
        getPage: convertPage(mocks.slotsGetPage, shape.toScheduleSlot)
      },
      professionals: {
        getList: convertPage(mocks.professionalsGetList, shape.toProfessional)
      }
    }
  };
});

import {
  clearCache,
  dateKeysToRange,
  invalidate,
  loadAgenda,
  loadProfessionalOptions,
  loadScheduleSlots
} from "@/services/queries";
import { isSlotBlocked, isSlotTaken } from "@/utils/appointment-utils";

const RANGE = {
  professionalIds: [] as string[],
  from: new Date(2026, 11, 14),
  to: new Date(2026, 11, 20, 23, 59, 59, 999)
};

function page(count: number, lastPage: number, offset = 0) {
  return {
    data: Array.from({ length: count }, (_, index) => ({
      id: `a${offset + index}`,
      status: "SCHEDULED"
    })),
    meta: { lastPage }
  };
}

describe("loadAgenda", () => {
  beforeEach(() => {
    clearCache();
    vi.clearAllMocks();
  });

  it("percorre todas as páginas: mais de 100 agendamentos não somem", async () => {
    mocks.appointmentsGetList.mockImplementation(
      ({ page: number }: { page: number }) =>
        Promise.resolve(
          number < 3 ? page(100, 3, (number - 1) * 100) : page(30, 3, 200)
        )
    );

    const result = await loadAgenda(RANGE);

    expect(result.items).toHaveLength(230);
    expect(result.truncated).toBe(false);
    expect(
      mocks.appointmentsGetList.mock.calls.map(call => call[0].page)
    ).toEqual([1, 2, 3]);
    const params = mocks.appointmentsGetList.mock.calls[0]![0];
    expect(params.limit).toBe(100);
    expect(params.preload).toContain("patient");
    expect(new Date(params.dateTo)).toEqual(RANGE.to);
  });

  it("marca como truncado acima do teto de páginas", async () => {
    mocks.appointmentsGetList.mockResolvedValue(page(100, 31));

    const result = await loadAgenda(RANGE);

    expect(result.truncated).toBe(true);
    expect(mocks.appointmentsGetList).toHaveBeenCalledTimes(30);
  });

  it("tira os bloqueios de agenda gravados como agendamento", async () => {
    mocks.appointmentsGetList.mockResolvedValue({
      data: [
        { id: "a", status: "SCHEDULED" },
        { id: "b", status: "BLOCKED" },
        { id: "c", status: "CONFIRMED", isBlocked: true }
      ],
      meta: { lastPage: 1 }
    });

    const result = await loadAgenda(RANGE);

    expect(result.items.map(item => item.id)).toEqual(["a"]);
  });

  it("filtra por profissional e cai no invalidate('appointments')", async () => {
    mocks.appointmentsGetList.mockResolvedValue(page(1, 1));
    const query = { ...RANGE, professionalIds: ["p2", "p1"] };

    await loadAgenda(query);
    await loadAgenda({ ...query, professionalIds: ["p1", "p2"] });
    expect(mocks.appointmentsGetList).toHaveBeenCalledTimes(1);
    expect(mocks.appointmentsGetList.mock.calls[0]![0].professionalIds).toEqual(
      ["p2", "p1"]
    );

    invalidate("appointments");
    await loadAgenda(query);
    expect(mocks.appointmentsGetList).toHaveBeenCalledTimes(2);
  });
});

describe("apoio da agenda", () => {
  beforeEach(() => {
    clearCache();
    vi.clearAllMocks();
  });

  it("horários vêm de todas as páginas", async () => {
    mocks.slotsGetPage.mockImplementation(
      ({ page: number }: { page: number }) =>
        Promise.resolve({
          data: [{ id: `s${number}`, professionalId: "p1" }],
          meta: { lastPage: 2 }
        })
    );

    const slots = await loadScheduleSlots();

    expect(slots.map(slot => slot.id)).toEqual(["s1", "s2"]);
  });

  it("profissionais: percorre todas as páginas", async () => {
    mocks.professionalsGetList.mockImplementation(
      ({ page: number }: { page: number }) =>
        Promise.resolve({
          data: Array.from({ length: number === 1 ? 100 : 5 }, (_, index) => ({
            id: `p${number}-${index}`,
            name: `Profissional ${number}-${index}`
          })),
          meta: { lastPage: 2 }
        })
    );

    const professionals = await loadProfessionalOptions();

    expect(professionals).toHaveLength(105);
    expect(professionals[0]).toEqual({ id: "p1-0", name: "Profissional 1-0" });
    expect(mocks.professionalsGetList).toHaveBeenCalledTimes(2);
  });

  it("intervalo do filtro de datas vai do início do primeiro dia ao fim do último", () => {
    expect(dateKeysToRange("2026-12-14", "2026-12-20")).toEqual({
      from: new Date(2026, 11, 14, 0, 0, 0, 0),
      to: new Date(2026, 11, 20, 23, 59, 59, 999)
    });
  });
});

describe("regra de horário ocupado (igual à API)", () => {
  it("cancelado, concluído e falta liberam o horário", () => {
    for (const status of ["CANCELLED", "cancelled", "COMPLETED", "no_show"]) {
      expect(isSlotTaken({ appointments: [{ status }] })).toBe(false);
    }
  });

  it("agendado ou confirmado ocupam; excluído não", () => {
    expect(isSlotTaken({ appointments: [{ status: "SCHEDULED" }] })).toBe(true);
    expect(isSlotTaken({ appointments: [{ status: "confirmed" }] })).toBe(true);
    expect(
      isSlotTaken({
        appointments: [{ status: "SCHEDULED", deletedAt: "2026-12-01" }]
      })
    ).toBe(false);
    expect(isSlotTaken({})).toBe(false);
  });

  it("BLOCKED e OCCUPIED são horários bloqueados", () => {
    expect(isSlotBlocked({ status: "BLOCKED" })).toBe(true);
    expect(isSlotBlocked({ status: "occupied" })).toBe(true);
    expect(isSlotBlocked({ status: "AVAILABLE" })).toBe(false);
  });
});
