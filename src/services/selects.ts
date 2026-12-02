import httpClient from "./http";
import type { SelectOption, SelectOptionsParams } from "../interfaces/selects";

export default {
  getAll: async ({
    resource,
    q,
    professionalId,
    ids,
    order,
    page = 1,
    limit = 20
  }: SelectOptionsParams): Promise<SelectOption[]> => {
    const response = await httpClient.get("/selects", {
      params: {
        resource,
        q: q || undefined,
        professional_id: professionalId || undefined,
        ids: ids?.join(",") || undefined,
        order,
        page,
        limit
      }
    });
    return response.data.data;
  }
};
