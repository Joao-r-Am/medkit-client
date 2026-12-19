import type { IExam, IPatient, IProcedure, IProfessional } from "./models";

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

/** Registro devolvido pelo `/selects` para cada recurso. */
export type SelectRecordMap = {
  patients: IPatient;
  professionals: IProfessional;
  exams: IExam;
  procedures: IProcedure;
};

/** Opção de um select remoto: o registro do recurso pedido. */
export type SelectOption<R extends SelectResource = SelectResource> =
  SelectRecordMap[R];
