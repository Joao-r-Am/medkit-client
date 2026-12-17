import { describe, expect, it } from "vitest";
import type {
  AppointmentStatus,
  IAppointment,
  IScheduleSlot
} from "@/interfaces/models";
import type { SchedulingInviteListItem } from "@/interfaces/scheduling-invite";
import {
  busiestUpcomingDay,
  countCreatedIn,
  invitesExpiringToday,
  occupancy,
  peakHours,
  percentChange,
  periodRange,
  previousRange,
  rankByProfessional,
  rankByService,
  statusBreakdown,
  trendBuckets
} from "@/utils/dashboard";

// Quarta-feira, 16/12/2026, 10h (horário local)
const NOW = new Date(2026, 11, 16, 10, 0, 0);

let seq = 0;
function appointment(
  start: Date,
  status: AppointmentStatus = "CONFIRMED",
  extra: Partial<IAppointment> = {}
): IAppointment {
  seq += 1;
  return {
    id: `a${seq}`,
    patient_id: "p1",
    professional_id: "pro1",
    start_time: start.toISOString(),
    end_time: start.toISOString(),
    status,
    ...extra
  };
}

function slot(start: Date, taken: boolean): IScheduleSlot {
  return {
    id: `s${start.getTime()}${taken}`,
    professional_id: "pro1",
    start_time: start.toISOString(),
    end_time: start.toISOString(),
    status: "available",
    appointments: taken ? [{ deletedAt: null }] : []
  };
}

describe("períodos", () => {
  it("7 e 30 dias terminam no fim de hoje", () => {
    const week = periodRange("7d", NOW);
    expect(week.from).toEqual(new Date(2026, 11, 10, 0, 0, 0, 0));
    expect(week.to).toEqual(new Date(2026, 11, 16, 23, 59, 59, 999));

    const month = periodRange("30d", NOW);
    expect(month.from).toEqual(new Date(2026, 10, 17, 0, 0, 0, 0));
  });

  it("12 meses começam no primeiro dia de 11 meses atrás", () => {
    expect(periodRange("12m", NOW).from).toEqual(new Date(2026, 0, 1));
  });

  it("comparação usa os dias anteriores ou o mesmo trecho do ano passado", () => {
    const week = previousRange("7d", periodRange("7d", NOW));
    expect(week.from).toEqual(new Date(2026, 11, 3));
    expect(week.to).toEqual(new Date(2026, 11, 9, 23, 59, 59, 999));

    const year = previousRange("12m", periodRange("12m", NOW));
    expect(year.from).toEqual(new Date(2025, 0, 1));
    expect(year.to).toEqual(new Date(2025, 11, 16, 23, 59, 59, 999));
  });
});

describe("evolução", () => {
  it("cria um balde por dia e conta todos os status", () => {
    const range = periodRange("7d", NOW);
    const buckets = trendBuckets("7d", range, [
      appointment(new Date(2026, 11, 16, 9)),
      appointment(new Date(2026, 11, 16, 15), "CANCELLED"),
      appointment(new Date(2026, 11, 10, 8))
    ]);
    expect(buckets).toHaveLength(7);
    expect(buckets[0]!.count).toBe(1);
    expect(buckets[6]!.count).toBe(2);
  });

  it("agrupa por mês em 12 meses e rotula só a cada 5 dias em 30", () => {
    const monthly = trendBuckets("12m", periodRange("12m", NOW), [
      appointment(new Date(2026, 5, 3))
    ]);
    expect(monthly).toHaveLength(12);
    expect(monthly[5]!.count).toBe(1);

    const daily = trendBuckets("30d", periodRange("30d", NOW), []);
    expect(daily).toHaveLength(30);
    expect(daily.filter(bucket => bucket.label !== "")).toHaveLength(6);
  });
});

describe("status e rankings", () => {
  const list = [
    appointment(NOW, "CONFIRMED", {
      professional_id: "a",
      professional: { name: "Dra. Ana" } as NonNullable<
        IAppointment["professional"]
      >,
      exam_id: "e1",
      exam: { name: "Hemograma" } as NonNullable<IAppointment["exam"]>
    }),
    appointment(NOW, "COMPLETED", {
      professional_id: "a",
      professional: { name: "Dra. Ana" } as NonNullable<
        IAppointment["professional"]
      >,
      procedure_id: "p1",
      procedure: { name: "Consulta" } as NonNullable<IAppointment["procedure"]>
    }),
    appointment(NOW, "CANCELLED", {
      professional_id: "b",
      professional: { name: "Dr. Bruno" } as NonNullable<
        IAppointment["professional"]
      >,
      exam_id: "e1"
    })
  ];

  it("conta cada status na ordem da rosca", () => {
    const slices = statusBreakdown(list);
    expect(slices.map(slice => [slice.status, slice.count])).toEqual([
      ["CONFIRMED", 1],
      ["SCHEDULED", 0],
      ["CANCELLED", 1],
      ["COMPLETED", 1]
    ]);
  });

  it("rankings ignoram cancelados", () => {
    expect(rankByProfessional(list)).toEqual([
      { id: "a", name: "Dra. Ana", count: 2 }
    ]);
    expect(
      rankByService(list).map(item => [item.name, item.kind, item.count])
    ).toEqual([
      ["Consulta", "Procedimento", 1],
      ["Hemograma", "Exame", 1]
    ]);
  });
});

describe("horários de pico", () => {
  it("monta Seg–Sáb de 8h a 18h e inclui domingo só se houver", () => {
    const rows = peakHours([appointment(new Date(2026, 11, 15, 10))]);
    expect(rows.map(row => row.day)).toEqual([
      "Seg",
      "Ter",
      "Qua",
      "Qui",
      "Sex",
      "Sáb"
    ]);
    expect(rows[1]!.cells).toHaveLength(11);
    expect(rows[1]!.cells.find(cell => cell.hour === 10)!.count).toBe(1);

    const withSunday = peakHours([appointment(new Date(2026, 11, 13, 20))]);
    expect(withSunday.at(-1)!.day).toBe("Dom");
    expect(withSunday[0]!.cells.at(-1)!.hour).toBe(20);
  });
});

describe("ocupação e avisos", () => {
  it("calcula a ocupação só com horários do período", () => {
    const slots = [
      slot(new Date(2026, 11, 16, 9), true),
      slot(new Date(2026, 11, 16, 10), false),
      slot(new Date(2026, 0, 2, 10), true)
    ];
    expect(occupancy(slots, periodRange("7d", NOW))).toEqual({
      total: 2,
      taken: 1,
      rate: 50
    });
    expect(occupancy([], periodRange("7d", NOW)).rate).toBeNull();
  });

  it("aponta o dia mais cheio dos próximos 7 dias acima do limite", () => {
    const friday = new Date(2026, 11, 18, 9);
    const slots = [
      slot(friday, true),
      slot(new Date(2026, 11, 18, 10), true),
      slot(new Date(2026, 11, 17, 9), false)
    ];
    expect(busiestUpcomingDay(slots, NOW)).toEqual({
      date: new Date(2026, 11, 18),
      rate: 100
    });
    expect(busiestUpcomingDay([slot(friday, false)], NOW)).toBeNull();
  });

  it("conta convites pendentes que vencem hoje", () => {
    const invite = (
      expires: Date,
      status: SchedulingInviteListItem["status"] = "pending"
    ) =>
      ({
        status,
        expires_at: expires.toISOString()
      }) as SchedulingInviteListItem;
    expect(
      invitesExpiringToday(
        [
          invite(new Date(2026, 11, 16, 18)),
          invite(new Date(2026, 11, 16, 18), "used"),
          invite(new Date(2026, 11, 17, 9)),
          invite(new Date(2026, 11, 16, 8))
        ],
        NOW
      )
    ).toBe(1);
  });

  it("novos pacientes e variação", () => {
    const range = periodRange("7d", NOW);
    expect(
      countCreatedIn(
        [
          { created_at: new Date(2026, 11, 12).toISOString() },
          { created_at: new Date(2026, 10, 1).toISOString() }
        ],
        range
      )
    ).toBe(1);
    expect(percentChange(208, 186)).toBe(12);
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(5, null)).toBeNull();
  });
});
