<template>
  <AuthShell v-bind="asideCopy">
    <template #aside>
      <AuthBenefits v-if="tab === 'login'" :items="BENEFITS" />
      <AuthSteps v-else :steps="SIGNUP_STEPS" :active="0" />
    </template>

    <div class="mk-auth-tabs" role="tablist" aria-label="Entrar ou criar conta">
      <button
        v-for="option in TABS"
        :key="option.value"
        type="button"
        role="tab"
        class="mk-auth-tabs__tab"
        :class="{ 'mk-auth-tabs__tab--active': tab === option.value }"
        :aria-selected="tab === option.value"
        :data-test="`tab-${option.value}`"
        @click="setTab(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <!-- keep-alive: trocar de aba não perde o que já foi digitado -->
    <KeepAlive>
      <LoginForm
        v-if="tab === 'login'"
        @change_auth="changeAuth"
        @create-account="setTab('create')"
      />
      <CreateAccountForm
        v-else
        :cnpjf="pendingCnpjf"
        @created="setTab('login')"
        @login="setTab('login')"
      />
    </KeepAlive>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import AuthBenefits from "@/components/auth/AuthBenefits.vue";
import AuthShell from "@/components/auth/AuthShell.vue";
import AuthSteps from "@/components/auth/AuthSteps.vue";
import CreateAccountForm from "@/components/auth/CreateAccountForm.vue";
import LoginForm from "@/components/auth/LoginForm.vue";

defineOptions({ name: "LoginPage" });

type Tab = "login" | "create";

const TABS: { value: Tab; label: string }[] = [
  { value: "login", label: "Entrar" },
  { value: "create", label: "Criar conta" }
];

const BENEFITS = [
  "Troque de clínica sem sair da conta",
  "Cada pessoa da equipe com o seu papel",
  "Link de autoagendamento sempre à mão"
];

const SIGNUP_STEPS = [
  { title: "Crie sua conta", hint: "Seus dados pessoais e de acesso." },
  { title: "Cadastre a clínica", hint: "Busque pelo CNPJ e confira os dados." },
  { title: "Chame a equipe", hint: "Convide por e-mail e defina os papéis." }
];

const route = useRoute();
const router = useRouter();

/** A aba vive na URL (`?tab=create`): a landing abre direto no cadastro. */
const tab = computed<Tab>(() =>
  route.query?.tab === "create" ? "create" : "login"
);

const pendingCnpjf = ref("");

const asideCopy = computed(() =>
  tab.value === "login"
    ? {
        headline: "Bom te ver de volta",
        lead: "Sua agenda do dia, os pacientes e o faturamento continuam exatamente como você deixou."
      }
    : { headline: "Comece a organizar sua clínica hoje" }
);

function setTab(value: Tab) {
  if (value === tab.value) return;
  void router.replace({
    path: "/login",
    query: value === "create" ? { tab: "create" } : {}
  });
}

/** Identificador não encontrado no login: abre o cadastro com ele preenchido. */
function changeAuth(cnpjf: string) {
  pendingCnpjf.value = cnpjf;
  setTab("create");
}
</script>

<style scoped lang="scss">
.mk-auth-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--mk-sand);
  border: 1px solid var(--mk-line);
}

.mk-auth-tabs__tab {
  flex: 1 1 0;
  height: 40px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--mk-graphite);
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }

  &--active {
    background: #fff;
    color: var(--mk-ink);
    box-shadow: 0 1px 2px rgba(34, 26, 21, 0.08);
  }
}
</style>
