import httpClient from "./http";
import { buildError } from "./utils";

type PatientsListParams = {
  limit?: number;
  offset?: number;
  type?: string | null;
};

const defaultPagination: PatientsListParams = {
  limit: 5,
  offset: 0
};

export default {
  /** Página da listagem com o `meta` do paginador (total, última página). */
  getList: async ({
    page = 1,
    limit = 100
  }: { page?: number; limit?: number } = {}) => {
    const response = await httpClient.get("/patients", {
      params: { page, limit }
    });
    return response.data as {
      data: unknown[];
      meta?: { total?: number; last_page?: number; lastPage?: number };
    };
  },

  getAll: async ({
    type,
    limit,
    offset
  }: PatientsListParams = defaultPagination) => {
    const query: Record<string, unknown> = { limit, offset };
    if (type) {
      query.type = type;
    }
    const response = await httpClient.get("/patients", {
      params: query
    });
    const { data } = response.data;
    return data;
  },

  /** Página com o total (`meta.total` do paginador da API). */
  getPage: async ({
    page = 1,
    limit = 5
  }: {
    page?: number;
    limit?: number;
  }) => {
    const response = await httpClient.get("/patients", {
      params: { page, limit }
    });
    const { data, meta } = response.data as {
      data: unknown[];
      meta?: { total?: number };
    };
    return {
      data: data ?? [],
      total: Number(meta?.total ?? data?.length ?? 0)
    };
  },

  getSummary: async () => {
    const response = await httpClient.get("/patients/");
    const { data } = response.data;
    return data;
  },

  create: async (payload: Record<string, unknown>) => {
    const response = await httpClient.post("/patients", payload);
    return { data: response, error: buildError(response) };
  },

  getById: async (id: string) => {
    const response = await httpClient.get(`/patients/${id}`);
    return { data: response.data, error: buildError(response) };
  },

  destroy: async (id: string) => {
    const response = await httpClient.delete(`/patients/${id}`);
    return { data: response.data, error: buildError(response) };
  },

  update: async (id: string, payload: Record<string, unknown>) => {
    const response = await httpClient.put(`/patients/${id}`, payload);
    return { data: response, error: buildError(response) };
  }
};
