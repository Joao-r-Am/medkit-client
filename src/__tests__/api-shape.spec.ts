import { describe, expect, it } from "vitest";
import {
  isAgendaBlock,
  normalizeAppointment,
  withSnakeKeys
} from "@/utils/api-shape";
import {
  periodRange,
  rankByProfessional,
  rankByService,
  statusBreakdown,
  trendBuckets
} from "@/utils/dashboard";

// Formato real da API (Lucid serializa em camelCase)
const apiAppointment = (id: string, status: string, extra = {}) => ({
  id,
  patientId: "p1",
  professionalId: "pro1",
  examId: null,
  procedureId: "proc1",
  startTime: "2026-12-15T10:00:00.000-03:00",
  endTime: "2026-12-15T10:30:00.000-03:00",
  status,
  isBlocked: false,
  professional: { name: "Dra. Ana" },
  procedure: { name: "Consulta" },
  ...extra
});

describe("formato da API", () => {
  it("acrescenta as chaves snake_case sem perder as originais", () => {
    const record = withSnakeKeys<Record<string, unknown>>({
      startTime: "x",
      createdAt: "y",
      name: "z"
    });
    expect(record).toMatchObject({
      startTime: "x",
      start_time: "x",
      created_at: "y",
      name: "z"
    });
  });

  it("normaliza status do legado para maiúsculas e reconhece bloqueios", () => {
    expect(normalizeAppointment(apiAppointment("1", "cancelled")).status).toBe(
      "CANCELLED"
    );
    expect(
      isAgendaBlock(
        normalizeAppointment(
          apiAppointment("2", "SCHEDULED", { isBlocked: true })
        )
      )
    ).toBe(true);
    expect(
      isAgendaBlock(normalizeAppointment(apiAppointment("3", "BLOCKED")))
    ).toBe(true);
  });

  it("dados da API em camelCase entram no gráfico, rankings e rosca", () => {
    const now = new Date(2026, 11, 16, 9);
    const list = [
      apiAppointment("1", "CONFIRMED"),
      apiAppointment("2", "no_show"),
      apiAppointment("3", "COMPLETED")
    ].map(normalizeAppointment);

    const buckets = trendBuckets("7d", periodRange("7d", now), list);
    expect(buckets.reduce((sum, bucket) => sum + bucket.count, 0)).toBe(3);

    expect(rankByProfessional(list)).toEqual([
      { id: "pro1", name: "Dra. Ana", count: 2 }
    ]);
    expect(rankByService(list)[0]).toMatchObject({
      name: "Consulta",
      kind: "Procedimento",
      count: 2
    });

    const slices = statusBreakdown(list);
    expect(slices.find(slice => slice.status === "NO_SHOW")).toMatchObject({
      label: "Não compareceu",
      count: 1
    });
  });
});
