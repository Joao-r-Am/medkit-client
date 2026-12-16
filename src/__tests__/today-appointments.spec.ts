import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAllMock } = vi.hoisted(() => ({ getAllMock: vi.fn() }));

vi.mock("@/services/index", () => ({
  default: { appointments: { getAll: getAllMock } }
}));

import { clearCache, loadTodayAppointmentsCount } from "@/services/queries";

describe("loadTodayAppointmentsCount", () => {
  beforeEach(() => {
    clearCache();
    getAllMock.mockReset();
  });

  it("conta os agendamentos do dia sem os cancelados", async () => {
    getAllMock.mockResolvedValue([
      { status: "SCHEDULED" },
      { status: "CONFIRMED" },
      { status: "CANCELLED" },
      { status: "COMPLETED" }
    ]);

    const now = new Date(2026, 11, 14, 15, 30);
    await expect(loadTodayAppointmentsCount(now)).resolves.toBe(3);

    const params = getAllMock.mock.calls[0]![0];
    expect(new Date(params.dateFrom)).toEqual(
      new Date(2026, 11, 14, 0, 0, 0, 0)
    );
    expect(new Date(params.dateTo)).toEqual(
      new Date(2026, 11, 14, 23, 59, 59, 999)
    );
  });

  it("resposta vazia conta zero", async () => {
    getAllMock.mockResolvedValue(null);
    await expect(loadTodayAppointmentsCount()).resolves.toBe(0);
  });
});
