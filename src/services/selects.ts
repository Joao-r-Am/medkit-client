import httpClient from "./http";
import { withSnakeKeys } from "../utils/api-shape";
import type { DataEnvelope } from "../interfaces/api";
import type {
  SelectOption,
  SelectOptionsParams,
  SelectResource
} from "../interfaces/selects";

export default {
  /** Opções de select (`/selects`): única rota da API com busca por `q`. */
  async getAll<R extends SelectResource>({
    resource,
    q,
    professionalId,
    ids,
    order,
    page = 1,
    limit = 20
  }: SelectOptionsParams & { resource: R }): Promise<SelectOption<R>[]> {
    const response = await httpClient.get<DataEnvelope<unknown[]>>("/selects", {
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
    return (response.data.data ?? []).map(item =>
      withSnakeKeys<SelectOption<R>>(item)
    );
  }
};
