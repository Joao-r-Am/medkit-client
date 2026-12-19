import httpClient from "./http";
import { buildError, type ServiceResult } from "./utils";
import { normalizeAppointment } from "../utils/api-shape";
import type { MessageResponse, Paginated } from "../interfaces/api";
import type { AppointmentPayload, IAppointment } from "../interfaces/models";

type AppointmentListParams = {
  page?: number;
  limit?: number;
  preload?: string;
  professionalIds?: string[];
  dateFrom?: string;
  dateTo?: string;
};

export default {
  /** Página de agendamentos (filtro por profissional e por início no período). */
  async getList({
    page = 1,
    limit = 20,
    preload,
    professionalIds,
    dateFrom,
    dateTo
  }: AppointmentListParams = {}): Promise<Paginated<IAppointment>> {
    const response = await httpClient.get<Paginated<unknown>>("/appointments", {
      params: {
        page,
        limit,
        preload,
        professional_ids: professionalIds?.join(","),
        date_from: dateFrom,
        date_to: dateTo
      }
    });
    return {
      data: (response.data.data ?? []).map(normalizeAppointment),
      meta: response.data.meta
    };
  },

  async getById(id: string): Promise<ServiceResult<IAppointment>> {
    const response = await httpClient.get<unknown>(`/appointments/${id}`, {
      params: { preload: "patient,professional,exam,procedure,scheduleSlot" }
    });
    return {
      data: normalizeAppointment(response.data),
      error: buildError(response)
    };
  },

  async create(payload: AppointmentPayload): Promise<IAppointment> {
    const response = await httpClient.post<unknown>("/appointments", payload);
    return normalizeAppointment(response.data);
  },

  async update(id: string, payload: AppointmentPayload): Promise<IAppointment> {
    const response = await httpClient.put<unknown>(
      `/appointments/${id}`,
      payload
    );
    return normalizeAppointment(response.data);
  },

  async destroy(id: string): Promise<MessageResponse> {
    const response = await httpClient.delete<MessageResponse>(
      `/appointments/${id}`
    );
    return response.data;
  }
};
