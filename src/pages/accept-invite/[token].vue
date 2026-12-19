<template>
  <AuthShell
    headline="Sua equipe está esperando"
    lead="Aceite o convite para entrar na clínica com o papel que o administrador escolheu."
  >
    <div class="mk-accept">
      <div v-if="loading" class="mk-accept__loading">
        <q-spinner color="primary" size="32px" />
        <p>Carregando convite…</p>
      </div>

      <div
        v-else-if="previewError"
        class="mk-accept__error"
        data-test="preview-error"
      >
        <q-icon name="sym_o_link_off" size="44px" />
        <h1 class="mk-step-title">Convite indisponível</h1>
        <p class="mk-step-lead">{{ previewError }}</p>
        <q-btn
          class="mk-btn-secondary"
          label="Ir para o MedKit"
          @click="goToAuth"
        />
      </div>

      <template v-else-if="preview">
        <p class="mk-eyebrow">Convite de equipe</p>
        <h1 class="mk-step-title"
          >Você foi convidado para a {{ preview.clinic.name }}</h1
        >

        <div class="mk-accept__card">
          <div v-if="preview.role" class="mk-accept__role">
            <RoleTag :role="preview.role.name" />
            <p v-if="ROLE_DESCRIPTIONS[preview.role.name]">
              {{ ROLE_DESCRIPTIONS[preview.role.name] }}
            </p>
          </div>
          <dl class="mk-accept__details">
            <div>
              <dt>Para</dt>
              <dd>{{ preview.email }}</dd>
            </div>
            <div v-if="preview.invited_by">
              <dt>Enviado por</dt>
              <dd>{{ preview.invited_by }}</dd>
            </div>
            <div>
              <dt>Expira em</dt>
              <dd class="mk-num">{{ formatDate(preview.expires_at) }}</dd>
            </div>
          </dl>
        </div>

        <p
          v-if="!hasSession"
          class="mk-accept__notice"
          data-test="login-required"
        >
          Entre ou crie sua conta com o e-mail
          <strong>{{ preview.email }}</strong> para aceitar o convite.
        </p>

        <q-btn
          v-if="hasSession"
          color="primary"
          class="full-width"
          icon="sym_o_check_circle"
          label="Aceitar convite"
          :loading="accepting"
          data-test="accept-invite"
          @click="accept"
        />
        <q-btn
          v-else
          color="primary"
          class="full-width"
          icon="sym_o_login"
          label="Entrar ou criar conta"
          data-test="go-to-auth"
          @click="goToAuthWithInvite"
        />
        <button
          v-if="hasSession"
          type="button"
          class="mk-link"
          data-test="switch-account"
          @click="logoutAndGoToAuth"
        >
          Usar outra conta
        </button>
      </template>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRoute, useRouter } from "vue-router";
import AuthShell from "@/components/auth/AuthShell.vue";
import RoleTag from "@/components/ui/RoleTag.vue";
import services from "@/services";
import { useClinicStore } from "@/stores/clinic";
import { useUserStore } from "@/stores/user";
import { errorCodeOf, errorStatusOf } from "@/utils/api-error";
import { formatDate } from "@/utils/date";
import {
  clearPendingInviteToken,
  storePendingInviteToken
} from "@/utils/pending-invite";
import { ROLE_DESCRIPTIONS } from "@/utils/team";
import type { IPublicInvitation } from "@/interfaces/invitation";

defineOptions({ name: "AcceptInvitePage" });

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const clinicStore = useClinicStore();
const userStore = useUserStore();

const token = computed(() => {
  const raw = (route.params as Record<string, unknown>).token;
  return Array.isArray(raw) ? String(raw[0] ?? "") : String(raw ?? "");
});

const preview = ref<IPublicInvitation | null>(null);
const loading = ref(true);
const previewError = ref<string | null>(null);
const accepting = ref(false);
const hasSession = computed(() => !!window.localStorage.getItem("token"));

onMounted(() => {
  void loadPreview();
});

async function loadPreview(): Promise<void> {
  loading.value = true;
  previewError.value = null;
  try {
    preview.value = await services.invitations.preview(token.value);
  } catch (error) {
    preview.value = null;
    previewError.value = previewErrorMessage(error);
  } finally {
    loading.value = false;
  }
}

function previewErrorMessage(error: unknown): string {
  if (errorStatusOf(error) === 410) {
    return "Este convite expirou. Peça um novo convite ao administrador da clínica.";
  }
  if (errorStatusOf(error) === 404) {
    return "Convite não encontrado ou já utilizado.";
  }
  return "Não foi possível carregar o convite agora. Tente novamente mais tarde.";
}

function goToAuth(): void {
  void router.push("/auth");
}

function goToAuthWithInvite(): void {
  storePendingInviteToken(token.value);
  void router.push("/auth");
}

/** Troca de conta: encerra a sessão atual e mantém o convite pendente. */
function logoutAndGoToAuth(): void {
  storePendingInviteToken(token.value);
  userStore.cleanCurrentUser();
  clinicStore.$reset();
  window.localStorage.removeItem("token");
  void router.push("/auth");
}

async function accept(): Promise<void> {
  accepting.value = true;
  try {
    const target = await clinicStore.acceptInvitation(token.value);
    $q.notify({
      type: "positive",
      message: "Convite aceito!",
      caption: "Bem-vindo(a) à equipe.",
      timeout: 3000
    });
    await router.push(target);
  } catch (error) {
    await handleAcceptError(error);
  } finally {
    accepting.value = false;
  }
}

async function handleAcceptError(error: unknown): Promise<void> {
  const code = errorCodeOf(error);

  if (code === "MEMBER_ALREADY_LINKED") {
    clearPendingInviteToken();
    $q.notify({
      type: "info",
      message: "Você já faz parte desta clínica.",
      timeout: 3000
    });
    await router.push(await clinicStore.resolveClinicRoute());
    return;
  }

  const messages: Record<string, string> = {
    INVITATION_EMAIL_MISMATCH: `Este convite foi emitido para ${preview.value?.email ?? "outro e-mail"}. Entre com a conta correta para aceitar.`,
    INVITATION_EXPIRED: "Este convite expirou. Peça um novo ao administrador.",
    INVITATION_NOT_FOUND: "Convite não encontrado ou já utilizado.",
    MEMBERSHIP_SUSPENDED:
      "Seu vínculo com esta clínica está suspenso. Fale com o administrador.",
    ROLE_NOT_INVITABLE: "O papel deste convite não é mais válido."
  };

  $q.notify({
    type: "negative",
    message: messages[code] ?? "Não foi possível aceitar o convite.",
    timeout: 4000
  });
}
</script>

<style scoped lang="scss">
.mk-accept {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-accept .mk-eyebrow {
  margin: 0;
}

.mk-accept__loading,
.mk-accept__error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 0;
  text-align: center;
  color: var(--mk-muted);

  p {
    margin: 0;
  }
}

.mk-accept__card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  background: var(--mk-sand);
  border-radius: 14px;
}

.mk-accept__role {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;

  p {
    margin: 0;
    font-size: 14px;
    color: var(--mk-graphite);
  }
}

.mk-accept__details {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;

  div {
    display: flex;
    gap: 8px;
  }

  dt {
    min-width: 92px;
    font-size: 13px;
    color: var(--mk-muted);
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
    color: var(--mk-ink);
  }
}

.mk-accept__notice {
  margin: 0;
  padding: 10px 14px;
  font-size: 14px;
  color: #6e500f;
  background: #f8edd6;
  border-radius: 10px;
}
</style>
