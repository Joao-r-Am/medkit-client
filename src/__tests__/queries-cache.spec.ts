import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  StaleClinicError,
  cached,
  clearCache,
  invalidate,
  isStaleError
} from "@/services/queries";

function setClinic(clinicId: string) {
  localStorage.setItem(
    "clinic",
    JSON.stringify({ membership_id: `m-${clinicId}`, clinic_id: clinicId })
  );
}

/** Deixa o `fetcher` agendar a Promise antes da troca de contexto. */
function tick() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

describe("services/queries cache", () => {
  beforeEach(() => {
    clearCache();
    localStorage.removeItem("clinic");
  });

  it("deduplica chamadas iguais dentro do TTL", async () => {
    const fetcher = vi.fn().mockResolvedValue("dado");

    const [first, second] = await Promise.all([
      cached("cache:dedupe", fetcher),
      cached("cache:dedupe", fetcher)
    ]);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(first).toBe("dado");
    expect(second).toBe("dado");
  });

  it("clearCache descarta tudo e força nova consulta", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce("clínica antiga")
      .mockResolvedValueOnce("clínica nova");

    await expect(cached("cache:clinic", fetcher)).resolves.toBe(
      "clínica antiga"
    );

    clearCache();

    await expect(cached("cache:clinic", fetcher)).resolves.toBe("clínica nova");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("erro não fica em cache", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("falhou"))
      .mockResolvedValueOnce("ok");

    await expect(cached("cache:error", fetcher)).rejects.toThrow("falhou");
    await expect(cached("cache:error", fetcher)).resolves.toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("ignora resposta lenta da clínica A após troca para B", async () => {
    setClinic("A");
    let resolveOld!: (value: string) => void;
    const fetchOld = vi.fn(
      () =>
        new Promise<string>(resolve => {
          resolveOld = resolve;
        })
    );
    const oldRequest = cached("cache:lenta", fetchOld);
    await tick();

    setClinic("B");
    clearCache();
    const fetchNew = vi.fn().mockResolvedValue("dado da B");
    const newRequest = cached("cache:lenta", fetchNew);

    resolveOld!("dado da A");

    await expect(oldRequest).rejects.toBeInstanceOf(StaleClinicError);
    await expect(newRequest).resolves.toBe("dado da B");
    expect(fetchOld).toHaveBeenCalledTimes(1);
    expect(fetchNew).toHaveBeenCalledTimes(1);
    expect(isStaleError(new StaleClinicError())).toBe(true);
    expect(isStaleError(new Error("falha real"))).toBe(false);
  });

  it("mantém chaves separadas por clinic_id", async () => {
    setClinic("A");
    const fetcher = vi.fn(async () => "dado");
    await cached("cache:escopo", fetcher);

    setClinic("B");
    await cached("cache:escopo", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);

    setClinic("A");
    await cached("cache:escopo", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("invalidate só descarta as chaves da clínica ativa", async () => {
    setClinic("A");
    const fetchA = vi.fn().mockResolvedValue("A");
    await cached("registros:item", fetchA);

    setClinic("B");
    const fetchB = vi.fn().mockResolvedValue("B");
    await cached("registros:item", fetchB);
    await cached("registros:outro", fetchB);

    invalidate("registros");
    await cached("registros:item", fetchB);
    await cached("registros:outro", fetchB);
    expect(fetchB).toHaveBeenCalledTimes(4);

    setClinic("A");
    await cached("registros:item", fetchA);
    expect(fetchA).toHaveBeenCalledTimes(1);
  });

  it("aborta a promise em voo quando invalidate descarta a entrada", async () => {
    setClinic("A");
    let rejectOld!: (error: unknown) => void;
    const fetchOld = vi.fn(
      () =>
        new Promise<string>((_, reject) => {
          rejectOld = reject;
        })
    );
    const request = cached("cache:invalidada", fetchOld);
    await tick();

    invalidate("cache:invalidada");
    rejectOld(new Error("erro de rede"));

    await expect(request).rejects.toBeInstanceOf(StaleClinicError);
  });
});
