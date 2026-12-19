import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appointmentsGetList: vi.fn(),
  patientsGetPage: vi.fn(),
  members: vi.fn(),
  invitationsList: vi.fn()
}));

vi.mock("@/services/index", () => ({
  default: {
    appointments: { getList: mocks.appointmentsGetList },
    patients: { getPage: mocks.patientsGetPage },
    clinics: { members: mocks.members },
    invitations: { list: mocks.invitationsList }
  }
}));

import {
  clearCache,
  invalidate,
  loadDayAppointments,
  loadRecentPatients,
  loadTeamSummary
} from "@/services/queries";

describe("loaders da Home", () => {
  beforeEach(() => {
    clearCache();
    vi.clearAllMocks();
  });

  it("agenda do dia vem em ordem de horário, com paciente e profissional", async () => {
    mocks.appointmentsGetList.mockResolvedValue({
      data: [
        { id: "b", start_time: "2026-12-14T15:00:00" },
        { id: "a", start_time: "2026-12-14T09:00:00" }
      ],
      meta: { lastPage: 1 }
    });

    const day = new Date(2026, 11, 14, 12);
    const result = await loadDayAppointments(day);

    expect(result.map(item => item.id)).toEqual(["a", "b"]);
    const params = mocks.appointmentsGetList.mock.calls[0]![0];
    expect(params.preload).toContain("patient");
    expect(params.preload).toContain("professional");
    expect(new Date(params.dateFrom)).toEqual(new Date(2026, 11, 14, 0, 0, 0));
  });

  it("salvar um agendamento (invalidate 'appointments') refaz a agenda do dia", async () => {
    mocks.appointmentsGetList.mockResolvedValue({ data: [], meta: {} });
    const day = new Date(2026, 11, 14);

    await loadDayAppointments(day);
    await loadDayAppointments(day);
    expect(mocks.appointmentsGetList).toHaveBeenCalledTimes(1);

    invalidate("appointments");
    await loadDayAppointments(day);
    expect(mocks.appointmentsGetList).toHaveBeenCalledTimes(2);
  });

  it("pacientes recentes trazem o total cadastrado e caem no invalidate('patients')", async () => {
    mocks.patientsGetPage.mockResolvedValue({
      data: [{ id: "p1", name: "Ana" }],
      total: 61
    });

    await expect(loadRecentPatients()).resolves.toEqual({
      items: [{ id: "p1", name: "Ana" }],
      total: 61
    });
    expect(mocks.patientsGetPage).toHaveBeenCalledWith({ page: 1, limit: 5 });

    invalidate("patients");
    await loadRecentPatients();
    expect(mocks.patientsGetPage).toHaveBeenCalledTimes(2);
  });

  it("equipe conta só membros ativos e convites pendentes não expirados", async () => {
    mocks.members.mockResolvedValue([
      { status: "active" },
      { status: "active" },
      { status: "suspended" }
    ]);
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    mocks.invitationsList.mockResolvedValue([
      { expires_at: tomorrow },
      { expires_at: yesterday }
    ]);

    await expect(loadTeamSummary("c1")).resolves.toEqual({
      activeMembers: 2,
      pendingInvites: 1
    });
    expect(mocks.invitationsList).toHaveBeenCalledWith("c1", "pending");
  });
});
