import httpClient from "./http";
import type { DataEnvelope } from "../interfaces/api";
import type {
  SchedulingInviteCreated,
  SchedulingInviteListItem,
  SchedulingInvitePayload
} from "../interfaces/scheduling-invite";

export default {
  async create(
    payload: SchedulingInvitePayload = {}
  ): Promise<SchedulingInviteCreated> {
    const response = await httpClient.post<SchedulingInviteCreated>(
      "/scheduling-invites",
      payload
    );
    return response.data;
  },

  async getAll(): Promise<SchedulingInviteListItem[]> {
    const response = await httpClient.get<
      DataEnvelope<SchedulingInviteListItem[]>
    >("/scheduling-invites");
    return response.data.data ?? [];
  },

  async revoke(id: string): Promise<{ revoked: boolean }> {
    const response = await httpClient.delete<{ revoked: boolean }>(
      `/scheduling-invites/${id}`
    );
    return response.data;
  }
};
