import AuthService from "./auth";
import UserService from "./users";
import PatientService from "./patients";
import AppointmentService from "./appointments";
import ProfessionalService from "./professionals";
import ExamService from "./exams";
import ProcedureService from "./procedures";
import SelectsService from "./selects";
import ScheduleSlotService from "./schedule-slots";
import SchedulingInvitesService from "./scheduling-invites";
import ClinicsService from "./clinics";
import InvitationsService from "./invitations";

export default {
  auth: AuthService,
  users: UserService,
  patients: PatientService,
  appointments: AppointmentService,
  professionals: ProfessionalService,
  exams: ExamService,
  procedures: ProcedureService,
  selects: SelectsService,
  scheduleSlots: ScheduleSlotService,
  schedulingInvites: SchedulingInvitesService,
  clinics: ClinicsService,
  invitations: InvitationsService
};
