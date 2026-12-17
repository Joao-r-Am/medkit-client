<template>
  <div class="mk-auth-form">
    <header class="mk-auth-form__header">
      <h1 class="mk-auth-form__title">Crie uma conta</h1>
      <p class="mk-auth-form__subtitle">
        Leva menos de dois minutos. A clínica você cadastra no passo seguinte.
      </p>
    </header>

    <q-form class="mk-auth-form__body" greedy @submit.prevent="handleSubmit">
      <div class="mk-form-grid">
        <FormField label="Nome" required for="signup-name">
          <q-input
            id="signup-name"
            v-model="state.name.value"
            placeholder="Maria"
            outlined
            autocomplete="given-name"
            :rules="[validateEmptyAndLength3]"
          />
        </FormField>
        <FormField label="Sobrenome" required for="signup-lastname">
          <q-input
            id="signup-lastname"
            v-model="state.lastname.value"
            placeholder="Silva"
            outlined
            autocomplete="family-name"
            :rules="[validateEmptyAndLength3]"
          />
        </FormField>
      </div>

      <FormField label="E-mail" required for="signup-email">
        <q-input
          id="signup-email"
          v-model="state.email.value"
          placeholder="maria.silva@gmail.com"
          outlined
          type="email"
          autocomplete="email"
          :rules="[validateEmptyAndEmail]"
        />
      </FormField>

      <FormField label="Senha" required for="signup-password">
        <q-input
          id="signup-password"
          v-model="state.password.value"
          outlined
          :type="showPassword ? 'text' : 'password'"
          autocomplete="new-password"
          :rules="[validatePassword]"
          aria-describedby="signup-password-hint"
        >
          <template #append>
            <q-btn
              flat
              round
              dense
              :icon="showPassword ? 'sym_o_visibility_off' : 'sym_o_visibility'"
              :aria-label="showPassword ? 'Ocultar senha' : 'Mostrar senha'"
              @click="showPassword = !showPassword"
            />
          </template>
        </q-input>
        <div
          class="mk-password-meter"
          role="meter"
          aria-label="Força da senha"
          aria-valuemin="0"
          aria-valuemax="3"
          :aria-valuenow="strength.score"
          :aria-valuetext="strength.label || 'vazia'"
        >
          <span
            v-for="bar in 3"
            :key="bar"
            class="mk-password-meter__bar"
            :class="{
              'mk-password-meter__bar--on': bar <= strength.score,
              'mk-password-meter__bar--strong': strength.score === 3
            }"
          />
        </div>
        <span
          id="signup-password-hint"
          class="mk-password-hint"
          data-test="password-hint"
        >
          <strong v-if="strength.label">{{ strength.label }} — </strong
          >{{ strength.hint }}
        </span>
      </FormField>

      <div class="mk-form-grid">
        <FormField label="Telefone" required for="signup-phone">
          <q-input
            id="signup-phone"
            v-model="state.phone.value"
            placeholder="(11) 99999-9999"
            outlined
            type="tel"
            autocomplete="tel"
            mask="(##) #####-####"
            unmasked-value
            :rules="[validateEmpty]"
          />
        </FormField>
        <FormField label="CPF/CNPJ" required for="signup-document">
          <q-input
            id="signup-document"
            :model-value="state.cnpjf.value"
            placeholder="000.000.000-00"
            outlined
            maxlength="18"
            :rules="[validateEmpty, validateEmptyAndLength14]"
            @update:model-value="onDocumentInput"
          />
        </FormField>
      </div>

      <FormField label="Área de especialidade" required for="signup-area">
        <q-select
          id="signup-area"
          v-model="state.especialty_area.value"
          :options="areaOptions"
          option-label="name"
          option-value="value"
          emit-value
          map-options
          placeholder="Selecione sua área"
          outlined
          use-input
          hide-selected
          fill-input
          input-debounce="0"
          :rules="[validateEmptyAndLength3]"
          @filter="onFilterArea"
        >
          <template #no-option>
            <q-item>
              <q-item-section class="text-grey">
                Nenhum resultado encontrado
              </q-item-section>
            </q-item>
          </template>
        </q-select>
      </FormField>

      <q-btn
        type="submit"
        color="primary"
        class="mk-auth-form__submit"
        label="Criar conta"
      />
    </q-form>

    <p class="mk-auth-form__footnote">
      Já tem conta?
      <a href="/login" data-test="go-login" @click.prevent="emit('login')"
        >Acesse aqui</a
      >.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { formatDocument } from "@/utils/validators";
import {
  validateEmptyAndLength3,
  validateEmptyAndEmail,
  validateEmpty,
  validateEmptyAndLength14
} from "@/utils/validators";
import FormField from "@/components/ui/FormField.vue";
import services from "@/services";
import { passwordStrength, validatePassword } from "@/utils/password";
import { EspecialtyAreaList } from "@/interfaces/users";
import { useUserStore } from "@/stores/user";
import { useClinicStore } from "@/stores/clinic";
import {
  clearPendingInviteToken,
  readPendingInviteToken
} from "@/utils/pending-invite";

defineOptions({ name: "CreateAccountForm" });

const props = defineProps<{ cnpjf: string }>();

const emit = defineEmits<{
  created: [];
  login: [];
}>();

const showPassword = ref(false);

const $q = useQuasar();
const router = useRouter();
const userStore = useUserStore();
const clinicStore = useClinicStore();

const areaOptions = ref([...EspecialtyAreaList]);

function onFilterArea(
  inputValue: string,
  update: (callback: () => void) => void
) {
  update(() => {
    const needle = inputValue.toLowerCase();
    areaOptions.value = EspecialtyAreaList.filter(option =>
      option.name.toLowerCase().includes(needle)
    );
  });
}

const state = reactive({
  name: { value: "" },
  lastname: { value: "" },
  email: { value: "" },
  password: { value: "" },
  phone: { value: "" },
  cnpjf: { value: props.cnpjf ?? "" },
  especialty_area: { value: "" }
});

const strength = computed(() => passwordStrength(state.password.value));

watch(
  () => props.cnpjf,
  (newVal: string | null) => {
    if (newVal) state.cnpjf.value = newVal;
  }
);

function onDocumentInput(value: string | number | null) {
  state.cnpjf.value = formatDocument(String(value ?? ""));
}

/** Cadastra o usuário e, com o cadastro feito, resolve o contexto de clínica. */
async function handleSubmit() {
  try {
    const { data, error } = await services.auth.register({
      name: state.name.value,
      lastname: state.lastname.value,
      especialty_area: String(state.especialty_area.value),
      email: state.email.value,
      password: state.password.value,
      phone: state.phone.value,
      cnpjf: state.cnpjf.value.replace(/\D/g, "")
    });

    if (error) {
      $q.notify({
        type: "warning",
        message: "Ocorreu um erro ao criar a conta",
        timeout: 3000
      });
      return;
    }

    const userData = data.data;
    if (!userData?.token) {
      $q.notify({
        type: "negative",
        message: "Ocorreu um erro ao criar a conta",
        caption: "Resposta inesperada do servidor",
        timeout: 3000
      });
      return;
    }

    window.localStorage.setItem("token", userData.token);
    userStore.setCurrentUser(userData);

    // Cadastro iniciado por um link de convite: aceita o convite já nesta
    // sessão e entra na clínica. Se falhar (ex.: e-mail diferente do convite),
    // avisa e segue para o fluxo padrão de conta sem clínica.
    const pendingInvite = readPendingInviteToken();
    if (pendingInvite) {
      try {
        const inviteTarget = await clinicStore.acceptInvitation(pendingInvite);
        await router.push(inviteTarget);
        $q.notify({
          type: "positive",
          message: "Convite aceito!",
          caption: "Bem-vindo(a) à equipe.",
          timeout: 3000
        });
        emit("created");
        return true;
      } catch {
        clearPendingInviteToken();
        $q.notify({
          type: "warning",
          message: "Não foi possível aceitar o convite",
          caption: "Abra novamente o link do e-mail para tentar de novo.",
          timeout: 3500
        });
      }
    }

    // Fluxo 0/1/n: conta nova ainda não tem clínica — vai para /clinics,
    // onde o novo usuário (futuro owner) cria a própria clínica.
    const target = await clinicStore.resolveClinicRoute();
    await router.push(target);

    $q.notify({
      type: "positive",
      message: "Conta criada!",
      caption: "Bem-vindo(a) ao MedKit!",
      timeout: 3000
    });
    emit("created");
    return true;
  } catch (err) {
    $q.notify({
      type: "negative",
      message: "Ocorreu um erro ao criar a conta",
      caption: (err as Error)?.message,
      timeout: 3000
    });
  }
}
</script>

<style scoped lang="scss">
@use "./auth-form";

.mk-password-hint {
  font-size: 12px;
  color: var(--mk-muted);

  strong {
    color: var(--mk-graphite);
  }
}
</style>
