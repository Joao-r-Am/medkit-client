import { registryService } from "./registry";
import { toProcedure } from "../utils/api-shape";
import type { IProcedure, ProcedurePayload } from "../interfaces/models";

export default registryService<IProcedure, ProcedurePayload>(
  "/procedures",
  toProcedure
);
