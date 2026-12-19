import { registryService } from "./registry";
import { toProfessional } from "../utils/api-shape";
import type { IProfessional, ProfessionalPayload } from "../interfaces/models";

export default registryService<IProfessional, ProfessionalPayload>(
  "/professionals",
  toProfessional
);
