<template>
  <q-dialog v-model="openModel" v-bind="sheetProps" @before-hide="resetForm">
    <AppDialogShell
      title="Convidar para a equipe"
      subtitle="Mandamos um e-mail. O convite expira em 7 dias."
      size="sm"
      @close="openModel = false"
    >
      <q-form id="invite-form" class="mk-invite" @submit.prevent="submit">
        <FormField label="E-mail" required for="invite-email">
          <q-input
            id="invite-email"
            v-model="form.email"
            type="email"
            placeholder="pessoa@clinica.com"
            outlined
            :rules="[requiredField('Informe o e-mail'), validEmail]"
            data-test="invite-email"
          />
        </FormField>

        <fieldset class="mk-invite__roles" data-test="invite-role">
          <legend class="mk-invite__legend">
            Papel<span aria-hidden="true"> *</span>
          </legend>

          <p v-if="loadingRoles" class="mk-invite__hint">Carregando papéis…</p>

          <label
            v-for="option in roleOptions"
            :key="option.value"
            class="mk-invite__role"
            :class="{
              'mk-invite__role--active': form.role_id === option.value
            }"
            :data-test="`invite-role-${option.name}`"
          >
            <input
              v-model="form.role_id"
              type="radio"
              name="invite-role"
              :value="option.value"
              class="mk-invite__radio"
            />
            <span class="mk-invite__role-text">
              <strong>{{ option.label }}</strong>
              <span>{{ option.description }}</span>
            </span>
          </label>

          <p
            v-if="roleMissing"
            class="mk-invite__error"
            role="alert"
            data-test="role-missing"
          >
            Selecione o papel
          </p>
        </fieldset>

        <p
          v-if="rolesError"
          class="mk-invite__error"
          role="alert"
          data-test="roles-error"
        >
          {{ rolesError }}
        </p>
      </q-form>

      <template #actions>
        <q-btn
          flat
          class="mk-btn-secondary"
          label="Cancelar"
          @click="openModel = false"
        />
        <q-btn
          color="primary"
          label="Enviar convite"
          icon="sym_o_send"
          type="submit"
          form="invite-form"
          :loading="submitting"
          data-test="submit-invite"
        />
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import FormField from "@/components/ui/FormField.vue";
import { useSheetDialog } from "@/composables/useSheetDialog";
import services from "@/services";
import { useClinicStore } from "@/stores/clinic";
import { errorCodeOf, errorStatusOf } from "@/utils/api-error";
import { roleLabel } from "@/utils/roles";
import { ROLE_DESCRIPTIONS, ROLE_ORDER } from "@/utils/team";

defineOptions({ name: "InviteDialog" });

type ValidationRule = (value: unknown) => true | string;

const openModel = defineModel<boolean>({ required: true });

const props = defineProps<{
  /** E-mail já preenchido (ex.: "Convidar de novo" um convite revogado). */
  email?: string | undefined;
}>();

const emit = defineEmits<{ (e: "created"): void }>();

const $q = useQuasar();
const { sheetProps } = useSheetDialog();
const clinicStore = useClinicStore();

const form = ref({ email: "", role_id: "" });
const submitting = ref(false);
const loadingRoles = ref(false);
const rolesError = ref<string | null>(null);
const roles = ref<{ id: string; name: string }[]>([]);
/** Só aparece depois de tentar enviar sem papel. */
const roleMissing = ref(false);

/**
 * Só papéis de sistema são convidáveis, e o owner nunca é concedido por
 * convite (a API também valida — aqui evitamos oferecer a opção).
 */
const roleOptions = computed(() =>
  roles.value
    .filter(role => role.name !== "owner")
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(role => ({
      name: role.name,
      label: roleLabel(role.name),
      description: ROLE_DESCRIPTIONS[role.name] ?? "",
      value: role.id
    }))
);

function rank(name: string): number {
  const index = ROLE_ORDER.indexOf(name);
  return index === -1 ? ROLE_ORDER.length : index;
}

watch(
  () => form.value.role_id,
  value => {
    if (value) roleMissing.value = false;
  }
);

watch(
  openModel,
  open => {
    if (!open) return;
    form.value.email = props.email ?? "";
    void loadRoles();
  },
  { immediate: true }
);

async function loadRoles(): Promise<void> {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  if (!clinicId) {
    rolesError.value = "Selecione uma clínica para convidar a equipe.";
    return;
  }

  loadingRoles.value = true;
  rolesError.value = null;
  try {
    const all = await services.clinics.roles(clinicId);
    roles.value = all
      .filter(role => role.is_system)
      .map(role => ({
        id: role.id,
        name: role.name
      }));
  } catch (error) {
    rolesError.value =
      errorStatusOf(error) === 403
        ? "Você não tem permissão para convidar membros."
        : "Não foi possível carregar os papéis agora.";
  } finally {
    loadingRoles.value = false;
  }
}

function requiredField(message: string): ValidationRule {
  return value => (value && String(value).trim().length > 0 ? true : message);
}

function validEmail(value: unknown): true | string {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim())
    ? true
    : "E-mail inválido";
}

function createErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);

  if (code === "TEAM_LIMIT_REACHED") {
    const details = (
      error as {
        response?: { data?: { details?: { max_users?: number } } };
      }
    ).response?.data?.details;
    const limit = details?.max_users;
    return limit
      ? `Limite de ${limit} usuários da clínica atingido.`
      : "Limite de usuários da clínica atingido.";
  }

  const messages: Record<string, string> = {
    INVITATION_PENDING: "Já existe um convite pendente para este e-mail.",
    MEMBER_ALREADY_LINKED: "Este e-mail já é membro da clínica.",
    MEMBER_SUSPENDED: "Este e-mail tem vínculo suspenso nesta clínica.",
    ROLE_NOT_ADMINISTRABLE:
      "Você não pode conceder permissões que excedem as suas.",
    ROLE_NOT_INVITABLE: "Este papel não pode ser concedido por convite.",
    ROLE_NOT_FOUND: "Papel não encontrado. Recarregue a lista."
  };

  const message = messages[code];
  if (message) {
    return message;
  }

  if (errorStatusOf(error) === 403) {
    return "Você não tem permissão para convidar membros.";
  }

  return "Não foi possível enviar o convite.";
}

async function submit(): Promise<void> {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  if (!clinicId) return;
  if (!form.value.role_id) {
    roleMissing.value = true;
    return;
  }

  submitting.value = true;
  try {
    await services.invitations.create(clinicId, {
      email: form.value.email.trim().toLowerCase(),
      role_id: form.value.role_id
    });
    openModel.value = false;
    $q.notify({
      type: "positive",
      message: "Convite enviado!",
      caption: "O destinatário receberá o link por e-mail.",
      timeout: 3000
    });
    emit("created");
  } catch (error) {
    $q.notify({
      type: "negative",
      message: createErrorMessage(error),
      timeout: 3500
    });
  } finally {
    submitting.value = false;
  }
}

function resetForm(): void {
  form.value = { email: "", role_id: "" };
  submitting.value = false;
  rolesError.value = null;
  roleMissing.value = false;
}
</script>

<style scoped lang="scss">
.mk-invite {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-invite__roles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.mk-invite__legend {
  margin-bottom: 6px;
  padding: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--mk-muted);
}

.mk-invite__role {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 44px;
  padding: 12px 14px;
  border: 1px solid var(--mk-line);
  border-radius: 10px;
  background: #fff;
  cursor: pointer;

  &:hover {
    border-color: var(--mk-field);
  }

  &:focus-within {
    outline: 2px solid var(--mk-sage);
    outline-offset: 1px;
  }

  &--active {
    border-color: var(--mk-sage);
    background: var(--mk-sage-soft);
  }
}

.mk-invite__radio {
  flex: none;
  width: 18px;
  height: 18px;
  margin: 2px 0 0;
  accent-color: var(--mk-sage);
}

.mk-invite__role-text {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-weight: 700;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-graphite);
  }
}

.mk-invite__hint {
  margin: 0;
  font-size: 13px;
  color: var(--mk-muted);
}

.mk-invite__error {
  margin: 0;
  font-size: 13px;
  color: var(--mk-tile-text);
}
</style>
