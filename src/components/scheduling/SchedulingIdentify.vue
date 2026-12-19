<template>
  <div class="mk-identify">
    <div v-if="mode === 'welcome'" class="mk-identify__welcome">
      <h1 class="mk-step-title">Que bom te ver de novo</h1>
      <div class="mk-identify__patient" data-test="welcome-patient">
        <AvatarInitials :name="maskedName" :size="44" variant="sage" />
        <div>
          <strong>{{ maskedName }}</strong>
          <span>CPF identificado</span>
        </div>
      </div>
      <q-btn
        color="primary"
        class="full-width"
        icon-right="sym_o_arrow_forward"
        label="Continuar"
        data-test="welcome-continue"
        @click="proceed"
      />
      <button type="button" class="mk-link" @click="reset">
        Usar outro CPF
      </button>
    </div>

    <template v-else>
      <h1 class="mk-step-title">{{
        mode === "register" ? "Faça seu pré-cadastro" : "Identifique-se"
      }}</h1>
      <p class="mk-step-lead">
        {{
          mode === "register"
            ? "Preencha seus dados para agendar seu horário."
            : "Informe seu CPF para começarmos."
        }}
      </p>

      <q-form
        v-if="mode === 'cpf'"
        class="mk-identify__form"
        @submit.prevent="onIdentify"
      >
        <FormField label="CPF" for="identify-cpf" hint="Apenas números">
          <q-input
            id="identify-cpf"
            v-model="cpf"
            outlined
            inputmode="numeric"
            placeholder="000.000.000-00"
            class="mk-num"
            :maxlength="14"
            autocomplete="off"
            :error="cpfError ? true : undefined"
            :error-message="cpfError"
            data-test="identify-cpf"
            @update:model-value="cpf = formatDocument(cpf)"
          />
        </FormField>
        <q-btn
          color="primary"
          type="submit"
          class="full-width"
          icon-right="sym_o_arrow_forward"
          label="Continuar"
          :loading="identifying"
          data-test="identify-submit"
        />
      </q-form>

      <q-form v-else class="mk-identify__form" @submit.prevent="onRegister">
        <FormField label="Nome completo" required for="register-name">
          <q-input
            id="register-name"
            v-model="form.name"
            outlined
            autocomplete="name"
            :error="errors.name ? true : undefined"
            :error-message="errors.name"
          />
        </FormField>
        <FormField label="Data de nascimento" required for="register-birth">
          <q-input
            id="register-birth"
            v-model="form.birth_date"
            type="date"
            outlined
            :error="errors.birth_date ? true : undefined"
            :error-message="errors.birth_date"
          />
        </FormField>
        <FormField label="Telefone / WhatsApp" required for="register-phone">
          <q-input
            id="register-phone"
            v-model="form.phone"
            outlined
            inputmode="tel"
            autocomplete="tel"
            placeholder="(11) 99999-9999"
            :error="errors.phone ? true : undefined"
            :error-message="errors.phone"
          />
        </FormField>
        <FormField label="E-mail" required for="register-email">
          <q-input
            id="register-email"
            v-model="form.email"
            type="email"
            outlined
            autocomplete="email"
            :error="errors.email ? true : undefined"
            :error-message="errors.email"
          />
        </FormField>
        <q-btn
          color="primary"
          type="submit"
          class="full-width"
          icon-right="sym_o_arrow_forward"
          label="Criar e continuar"
          :loading="registering"
          data-test="register-submit"
        />
        <button type="button" class="mk-link" @click="reset">Voltar</button>
      </q-form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import FormField from "@/components/ui/FormField.vue";
import publicScheduling from "@/services/public-scheduling";
import toasty from "@/utils/toast";
import { formatDocument, validateDocument } from "@/utils/validators";
import type { SchedulingIdentifyResult } from "@/interfaces/public-scheduling";

defineOptions({ name: "SchedulingIdentify" });

const props = defineProps<{ token: string }>();
const emit = defineEmits<{ (e: "identified", patientId: string): void }>();

type Mode = "cpf" | "register" | "welcome";

const mode = ref<Mode>("cpf");
const cpf = ref("");
const cpfError = ref("");
const identifying = ref(false);

const patient = ref<
  Extract<SchedulingIdentifyResult, { exists: true }>["patient"] | null
>(null);

const maskedName = computed(() => patient.value?.name_masked ?? "");

const form = reactive({ name: "", birth_date: "", phone: "", email: "" });
const errors = reactive<Record<string, string>>({});
const registering = ref(false);

function reset() {
  mode.value = "cpf";
  cpfError.value = "";
  patient.value = null;
}

function proceed() {
  if (patient.value) {
    emit("identified", patient.value.id);
  }
}

async function onIdentify() {
  cpfError.value = "";
  const clean = cpf.value.replace(/\D/g, "");
  const validation = validateDocument(clean);
  if (validation !== true) {
    cpfError.value = validation;
    return;
  }

  identifying.value = true;
  try {
    const result = await publicScheduling.identify(props.token, clean);
    if (result.exists) {
      patient.value = result.patient;
      mode.value = "welcome";
    } else {
      mode.value = "register";
    }
  } catch (err) {
    toasty.errorToasty(
      { title: "Não foi possível identificar o CPF", msg: "Tente novamente" },
      err
    );
  } finally {
    identifying.value = false;
  }
}

function validateForm(): boolean {
  Object.keys(errors).forEach(key => delete errors[key]);

  if (form.name.trim().length < 2) errors.name = "*Informe seu nome completo";
  if (!form.birth_date) errors.birth_date = "*Informe a data de nascimento";
  if (!form.email.trim().includes("@"))
    errors.email = "*Informe um e-mail válido";
  if (form.phone.replace(/\D/g, "").length < 8) {
    errors.phone = "*Informe um telefone válido";
  }

  return Object.keys(errors).length === 0;
}

async function onRegister() {
  if (!validateForm()) return;

  registering.value = true;
  try {
    const result = await publicScheduling.register(props.token, {
      cpf: cpf.value.replace(/\D/g, ""),
      name: form.name.trim(),
      birth_date: form.birth_date,
      phone: form.phone,
      email: form.email.trim()
    });
    emit("identified", result.patient_id);
  } catch (err) {
    const message = (err as { response?: { data?: { message?: string } } })
      .response?.data?.message;
    toasty.errorToasty(
      {
        title: "Não foi possível criar o pré-cadastro",
        msg: message ?? "Verifique os dados"
      },
      err
    );
  } finally {
    registering.value = false;
  }
}
</script>

<style scoped lang="scss">
.mk-identify,
.mk-identify__welcome,
.mk-identify__form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mk-identify__patient {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: var(--mk-sand);
  border-radius: 14px;

  div {
    display: flex;
    flex-direction: column;
  }

  strong {
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}
</style>
