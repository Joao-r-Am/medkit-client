import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  registerContextReset,
  subscribe,
  notify
} from "@/services/clinic-lifecycle";
import { cached } from "@/services/queries";

describe("services/clinic-lifecycle", () => {
  beforeEach(() => {
    localStorage.removeItem("clinic");
    notify();
  });

  it("notify limpa o cache e avisa os inscritos", async () => {
    const cleanup = vi.fn();
    const unsubscribe = subscribe(cleanup);
    const fetcher = vi.fn().mockResolvedValue("dado");

    await cached("lifecycle:cache", fetcher);
    notify();

    expect(cleanup).toHaveBeenCalledTimes(1);
    await cached("lifecycle:cache", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);

    unsubscribe();
    notify();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("limpa o contexto em memória só quando solicitado", () => {
    const reset = vi.fn();
    const unregister = registerContextReset(reset);

    notify();
    expect(reset).not.toHaveBeenCalled();

    notify({ clearContext: true });
    expect(reset).toHaveBeenCalledTimes(1);

    unregister();
    notify({ clearContext: true });
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
