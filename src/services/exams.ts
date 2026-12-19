import { registryService } from "./registry";
import { toExam } from "../utils/api-shape";
import type { ExamPayload, IExam } from "../interfaces/models";

/** Catálogo global (TUSS): criar, editar e excluir exigem usuário root. */
export default registryService<IExam, ExamPayload>("/exams", toExam);
