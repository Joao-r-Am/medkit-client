import httpClient from "./http";
import { toScheduleSlot } from "../utils/api-shape";
import type { PageParams, Paginated } from "../interfaces/api";
import type { IScheduleSlot } from "../interfaces/models";

export default {
  /** Página de horários, por padrão com os agendamentos de cada um. */
  async getPage({
    page = 1,
    limit = 100,
    preload = "appointments"
  }: PageParams & { preload?: string } = {}): Promise<
    Paginated<IScheduleSlot>
  > {
    const response = await httpClient.get<Paginated<unknown>>(
      "/schedule-slots",
      { params: { page, limit, preload } }
    );
    return {
      data: (response.data.data ?? []).map(toScheduleSlot),
      meta: response.data.meta
    };
  }
};
