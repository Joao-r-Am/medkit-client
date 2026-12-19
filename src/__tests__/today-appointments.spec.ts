import { beforeEach, describe, expect, it, vi } from "vitest";

const { getListMock } = vi.hoisted(() => ({ getListMock: vi.fn() }));

vi.mock("@/services/index", async () => {
  const { convertPage } = await import("@/__tests__/helpers/service-shape");
  const { normalizeAppointment } =
    await vi.importActual<typeof import("@/utils/api-shape")>(
      "@/utils/api-shape"
    );
  return {
    default: {
      appointments: { getList: convertPage(getListMock, normalizeAppointment) }
    }
  };
});

import { clearCache, loadTodayAppointmentsCount } from "@/services/queries";

describe("loadTodayAppointmentsCount", () => {
  beforeEach(() => {
    clearCache();
    getListMock.mockReset();
  });

  it("conta os agendamentos do dia sem os cancelados (inclusive legado em minúsculas)", async () => {
    getListMock.mockResolvedValue({
      data: [
        { status: "SCHEDULED" },
        { status: "CONFIRMED" },
        { status: "CANCELLED" },
        { status: "cancelled" },
        { status: "COMPLETED" }
      ],
      meta: { lastPage: 1 }
    });

    const now = new Date(2026, 11, 14, 15, 30);
    await expect(loadTodayAppointmentsCount(now)).resolves.toBe(3);

    const params = getListMock.mock.calls[0]![0];
    expect(new Date(params.dateFrom)).toEqual(
      new Date(2026, 11, 14, 0, 0, 0, 0)
    );
    expect(new Date(params.dateTo)).toEqual(
      new Date(2026, 11, 14, 23, 59, 59, 999)
    );
  });

  it("soma todas as páginas (a API corta em 100 por página)", async () => {
    getListMock.mockImplementation(({ page }: { page: number }) =>
      Promise.resolve({
        data: Array.from({ length: page < 3 ? 100 : 20 }, () => ({
          status: "SCHEDULED"
        })),
        meta: { lastPage: 3 }
      })
    );

    await expect(loadTodayAppointmentsCount()).resolves.toBe(220);
    expect(getListMock).toHaveBeenCalledTimes(3);
    expect(getListMock.mock.calls.map(call => call[0].limit)).toEqual([
      100, 100, 100
    ]);
  });

  it("resposta vazia conta zero", async () => {
    getListMock.mockResolvedValue({ data: [], meta: {} });
    await expect(loadTodayAppointmentsCount()).resolves.toBe(0);
  });
});
