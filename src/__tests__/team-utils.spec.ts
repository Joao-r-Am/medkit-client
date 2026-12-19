import { describe, expect, it } from "vitest";
import type { IClinicMember } from "@/interfaces/clinic";
import { MembershipStatus } from "@/interfaces/clinic";
import type { ITeamInvitation } from "@/interfaces/invitation";
import { buildTeamRows } from "@/utils/team";

const NOW = new Date(2026, 11, 19, 12).getTime();

function member(id: string, email: string, extra: Partial<IClinicMember> = {}) {
  return {
    membership_id: id,
    status: MembershipStatus.ACTIVE,
    user: { id: `u-${id}`, name: id.toUpperCase(), lastname: null, email },
    roles: [{ id: "r", name: "operator" }],
    ...extra
  } as IClinicMember;
}

function invite(
  id: string,
  email: string,
  extra: Partial<ITeamInvitation> = {}
): ITeamInvitation {
  return {
    id,
    clinic_id: "c1",
    email,
    status: "pending",
    expires_at: new Date(NOW + 86_400_000).toISOString(),
    accepted_at: null,
    role: { id: "r", name: "admin" },
    invited_by: { id: "u1", name: "Joana" },
    ...extra
  };
}

describe("buildTeamRows", () => {
  it("membro empresta 'convidado por · aceito em' do convite aceito (e-mail sem caixa)", () => {
    const rows = buildTeamRows(
      [member("m1", "Bruno@X.com")],
      [
        invite("i1", "bruno@x.com", {
          status: "accepted",
          accepted_at: "2026-11-19T12:00:00.000Z"
        })
      ],
      null,
      NOW
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: "member",
      status: "active",
      context: "Convidado por Joana · aceito em 19/11/2026"
    });
  });

  it("convite aceito sem membro (removido) continua visível como Aceito", () => {
    const rows = buildTeamRows(
      [],
      [invite("i1", "foi@x.com", { status: "accepted", accepted_at: null })],
      null,
      NOW
    );

    expect(rows[0]).toMatchObject({ status: "accepted", filter: "active" });
  });

  it("ordena: você, membros por nome, pendentes por validade, expirados, revogados", () => {
    const rows = buildTeamRows(
      [
        member("zeca", "z@x.com"),
        member("me", "me@x.com"),
        member("ana", "a@x.com", { status: MembershipStatus.SUSPENDED })
      ],
      [
        invite("revoked", "r@x.com", { status: "revoked" }),
        invite("expired", "e@x.com", {
          expires_at: new Date(NOW - 1000).toISOString()
        }),
        invite("late", "l@x.com", {
          expires_at: new Date(NOW + 5 * 86_400_000).toISOString()
        }),
        invite("soon", "s@x.com")
      ],
      "u-me",
      NOW
    );

    expect(rows.map(row => row.key)).toEqual([
      "member:me",
      "member:ana",
      "member:zeca",
      "invitation:soon",
      "invitation:late",
      "invitation:expired",
      "invitation:revoked"
    ]);
    expect(rows[0]).toMatchObject({ isSelf: true, context: "Você" });
    expect(rows[1]!.status).toBe("suspended");
    expect(rows[5]).toMatchObject({
      status: "expired",
      filter: "pending",
      context: "Convidado por Joana · expirou em 19/12/2026"
    });
    expect(rows[6]).toMatchObject({
      filter: "revoked",
      context: "Convite revogado · convidado por Joana"
    });
  });
});
