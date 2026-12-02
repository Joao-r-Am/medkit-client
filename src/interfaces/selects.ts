export type SelectResource =
  | "professionals"
  | "patients"
  | "exams"
  | "procedures";

export type SelectOptionsParams = {
  resource: SelectResource;
  q?: string | undefined;
  professionalId?: string | undefined;
  ids?: string[] | undefined;
  order?: SelectOrder | undefined;
  page?: number | undefined;
  limit?: number | undefined;
};

export type SelectOrder = "recent" | "name";

export type SelectOption = Record<string, unknown>;
