<template>
  <div class="mk-auth-form">
    <template v-if="step === 'identify'">
      <header class="mk-auth-form__header">
        <h1 class="mk-auth-form__title">Acesse sua conta</h1>
        <p class="mk-auth-form__subtitle">
          Comece pelo e-mail ou CPF cadastrado.
        </p>
      </header>

      <q-form
        class="mk-auth-form__body"
        greedy
        @submit.prevent="handleIdentify"
      >
        <FormField label="E-mail ou CPF/CNPJ" for="login-identifier">
          <q-input
            id="login-identifier"
            :model-value="state.identifier.value"
            placeholder="voce@clinica.com ou 000.000.000-00"
            outlined
            autofocus
            autocomplete="username"
            :rules="[validateEmailOrDocument]"
            @update:model-value="onIdentifierInput"
          />
        </FormField>

        <q-btn
          type="submit"
          color="primary"
          class="mk-auth-form__submit"
          label="Continuar"
          icon-right="sym_o_arrow_forward"
          :loading="identifying"
        />

        <div class="mk-auth-form__divider"><span>ou</span></div>

        <SoonFeature block>
          <q-btn
            class="mk-btn-secondary full-width"
            icon="sym_o_mail"
            label="Receber um link por e-mail"
          />
        </SoonFeature>
      </q-form>

      <p class="mk-auth-form__footnote">
        Recebeu um convite da equipe?
        <a
          href="/login?tab=create"
          data-test="go-create-account"
          @click.prevent="emit('create-account')"
          >Crie sua conta aqui</a
        >.
      </p>
    </template>

    <template v-else>
      <q-btn
        flat
        class="mk-auth-form__back"
        icon="sym_o_arrow_back"
        label="Voltar"
        @click="goBackToIdentify"
      />

      <header class="mk-auth-form__header">
        <h1 class="mk-auth-form__title">Digite sua senha</h1>
        <p class="mk-auth-form__subtitle">Só mais um passo para entrar.</p>
      </header>

      <div class="mk-auth-form__account">
        <AvatarInitials
          :name="state.identifier.value"
          :letters="1"
          :size="40"
          variant="shell"
        />
        <span class="mk-auth-form__account-text">
          <span class="mk-auth-form__account-caption">Acessando como</span>
          <span class="mk-auth-form__account-id">{{
            state.identifier.value
          }}</span>
        </span>
        <q-btn
          flat
          dense
          color="primary"
          label="Trocar"
          class="mk-auth-form__account-switch"
          @click="goBackToIdentify"
        />
      </div>

      <q-form class="mk-auth-form__body" greedy @submit.prevent="handleSubmit">
        <FormField label="Senha" for="login-password">
          <q-input
            id="login-password"
            v-model="state.password.value"
            outlined
            autofocus
            autocomplete="current-password"
            :type="showPassword ? 'text' : 'password'"
            :rules="[validateEmptyAndLength3]"
            :error="!!passwordError"
            :error-message="passwordError"
            @update:model-value="passwordError = ''"
          >
            <template #append>
              <q-btn
                flat
                round
                dense
                :icon="
                  showPassword ? 'sym_o_visibility_off' : 'sym_o_visibility'
                "
                :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>
        </FormField>

        <SoonFeature>
          <q-btn flat dense color="primary" label="Esqueci minha senha" />
        </SoonFeature>

        <q-btn
          type="submit"
          color="primary"
          class="mk-auth-form__submit"
          label="Entrar"
          icon-right="sym_o_login"
          :loading="submitting"
        />
      </q-form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import {
  validateEmptyAndLength3,
  validateEmailOrDocument,
  formatDocument,
  stripDocumentFormatting
} from "@/utils/validators";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import FormField from "@/components/ui/FormField.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import services from "@/services";
import { useUserStore } from "@/stores/user";
import { useClinicStore } from "@/stores/clinic";
import {
  clearPendingInviteToken,
  readPendingInviteToken
} from "@/utils/pending-invite";

defineOptions({ name: "LoginForm" });

const router = useRouter();
const $q = useQuasar();
const userStore = useUserStore();
const clinicStore = useClinicStore();

type Step = "identify" | "password";

const step = ref<Step>("identify");
const showPassword = ref(false);
const identifying = ref(false);
const submitting = ref(false);

const emit = defineEmits<{
  change_auth: [cnpjf: string];
  "create-account": [];
}>();

/** Erro de credencial mostrado no próprio campo de senha. */
const passwordError = ref("");

const state = reactive({
  identifier: { value: "" },
  password: { value: "" }
});

/** Aplica máscara de CPF/CNPJ quando o valor não é um e-mail. */
function onIdentifierInput(value: unknown) {
  const raw = String(value ?? "");
  state.identifier.value = raw.includes("@") ? raw : formatDocument(raw);
}

/** Documento vai sem máscara (formato salvo no banco); e-mail segue cru. */
function normalizedIdentifier(): string {
  const raw = state.identifier.value.trim();
  return raw.includes("@") ? raw : stripDocumentFormatting(raw);
}

function notifyWarning(message: string, caption?: string) {
  $q.notify({
    type: "warning",
    message,
    ...(caption ? { caption } : {}),
    timeout: 3000
  });
}

function notifyNegative(message: string, caption?: string) {
  $q.notify({
    type: "negative",
    message,
    ...(caption ? { caption } : {}),
    timeout: 3000
  });
}

/** Status e mensagem do erro rejeitado (o `catch` recebe `unknown`). */
function errorStatus(err: unknown): { msg: string; status: number } {
  const shape = (typeof err === "object" && err !== null ? err : {}) as {
    status?: number;
    data?: { message?: string };
    message?: string;
  };
  return {
    msg: shape.data?.message ?? shape.message ?? "Erro desconhecido",
    status: shape.status ?? 500
  };
}

/** Verifica se o usuário existe antes de pedir a senha. */
async function handleIdentify() {
  identifying.value = true;
  try {
    const { error } = await services.auth.findByCnpjfOrUsername(
      normalizedIdentifier()
    );
    if (!error) {
      step.value = "password";
      return;
    }

    notifyNegative("Erro ao fazer login", "Resposta inesperada do servidor");
  } catch (err) {
    const { status, msg } = errorStatus(err);

    const messages: Record<number, string> = {
      404: "Usuário não encontrado! Verifique o e-mail ou CPF/CNPJ informado.",
      429: "Muitas tentativas. Aguarde 1 minuto antes de tentar novamente."
    };

    if (msg == "User not found") {
      emit("change_auth", state.identifier.value);
      return;
    }

    if (messages[status]) {
      notifyWarning(
        messages[status] ?? "Ocorreu um erro ao verificar o usuário"
      );
    } else {
      notifyNegative(
        "Ocorreu um erro ao verificar o usuário",
        (err as Error)?.message ?? "Tente novamente mais tarde"
      );
    }
  } finally {
    identifying.value = false;
  }
}

function goBackToIdentify() {
  step.value = "identify";
  state.password.value = "";
  passwordError.value = "";
}

/** Envia as credenciais, guarda o token e redireciona ao painel. */
async function handleSubmit() {
  submitting.value = true;
  try {
    const { data, error } = await services.auth.login({
      identificator: normalizedIdentifier(),
      password: state.password.value
    });

    if (!error) {
      const token = data.data?.token;
      if (!token) {
        notifyNegative(
          "Erro ao fazer login",
          "Resposta inesperada do servidor"
        );
        return;
      }

      window.localStorage.setItem("token", token);
      userStore.setCurrentUser(data.data);

      // Quem chegou por um link de convite entra direto na clínica que o
      // concedeu; se o aceite falhar (ex.: e-mail diferente), avisa e segue
      // no fluxo normal (o link do e-mail continua válido).
      const pendingInvite = readPendingInviteToken();
      if (pendingInvite) {
        try {
          const inviteTarget =
            await clinicStore.acceptInvitation(pendingInvite);
          await router.push(inviteTarget);
          $q.notify({
            type: "positive",
            message: "Convite aceito!",
            caption: "Bem-vindo(a) à equipe.",
            timeout: 3000
          });
          return;
        } catch {
          clearPendingInviteToken();
          notifyWarning(
            "Não foi possível aceitar o convite",
            "Entre com o e-mail convidado ou abra novamente o link do e-mail."
          );
        }
      }

      // Fluxo 0/1/n: entra direto se existe um único vínculo ativo; senão
      // vai para /clinics (escolher ou criar).
      const target = await clinicStore.resolveClinicRoute();
      await router.push(target);
      $q.notify({
        type: "positive",
        message: "Login efetuado com sucesso!",
        caption: "Bem-vindo(a)!",
        timeout: 3000
      });
      return;
    }
  } catch (err) {
    const { status, msg } = errorStatus(err);

    const messages: Record<number, string> = {
      401: "E-mail/CPF-CNPJ ou senha inválidos",
      400: "Ocorreu um erro ao fazer login",
      500: "Ocorreu um erro ao fazer login"
    };

    if (status === 401) {
      passwordError.value = "E-mail/CPF-CNPJ ou senha inválidos.";
    }

    if (messages[status]) {
      notifyWarning(messages[status] ?? "Ocorreu um erro ao fazer login");
    } else {
      notifyNegative(
        "Erro inesperado",
        (err as Error)?.message ?? "Tente novamente mais tarde"
      );
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
@use "./auth-form";
</style>
