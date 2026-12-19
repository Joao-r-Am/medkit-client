import { registryService } from "./registry";
import { toPatient } from "../utils/api-shape";
import type { IPatient, PatientPayload } from "../interfaces/models";

export default registryService<IPatient, PatientPayload>(
  "/patients",
  toPatient
);
