<template>
  <q-dialog v-model="openModel" v-bind="sheetProps" @before-hide="resetForm">
    <AppDialogShell
      :title="foundClinic ? 'Esta clínica já está aqui' : 'Criar clínica'"
      :subtitle="
        foundClinic
          ? 'Ela já está cadastrada no MedKit. Confirme para se vincular.'
          : 'Comece pelo CNPJ: buscamos os dados para você conferir.'
      "
      @close="openModel = false"
    >
      <q-form
        id="create-clinic-form"
        class="mk-create-clinic"
        @submit.prevent="submitCreateClinic"
      >
        <FormField label="CNPJ" required for="create-clinic-cnpj">
          <div class="mk-create-clinic__lookup">
            <q-input
              id="create-clinic-cnpj"
              v-model="createForm.cnpjf"
              outlined
              inputmode="numeric"
              placeholder="00.000.000/0000-00"
              class="mk-create-clinic__cnpj mk-num"
              :readonly="lookingUp"
              :rules="[requiredField('Informe o CNPJ'), validCnpj]"
              data-test="create-clinic-cnpj"
              @update:model-value="onCnpjInput"
            />
            <q-btn
              class="mk-btn-secondary"
              icon="sym_o_travel_explore"
              :label="lookingUp ? 'Buscando...' : 'Buscar dados'"
              :disable="lookingUp || cnpjDigits.length !== 14"
              data-test="lookup-cnpj"
              @click="lookupCnpjData"
            />
          </div>
        </FormField>

        <p
          v-if="lookupError"
          class="mk-create-clinic__error"
          role="alert"
          data-test="lookup-error"
        >
          {{ lookupError }}
        </p>

        <p
          v-else-if="lookupFilled && !foundClinic"
          class="mk-create-clinic__found"
          role="status"
          data-test="lookup-found"
        >
          <q-icon name="sym_o_check_circle" size="18px" />
          Dados encontrados na Receita. Confira e complete o que faltar.
        </p>

        <!-- Clínica local existe: painel de vínculo em vez do form de criação -->
        <div
          v-if="foundClinic"
          class="mk-create-clinic__join"
          data-test="join-clinic-panel"
        >
          <AvatarInitials
            :name="foundClinic.name"
            :size="44"
            shape="square"
            variant="sage"
          />
          <div class="mk-create-clinic__join-text">
            <span class="mk-create-clinic__join-name">{{
              foundClinic.name
            }}</span>
            <span class="mk-create-clinic__join-cnpj mk-num">
              CNPJ {{ formatDocument(foundClinic.cnpjf ?? "") }}
            </span>
            <span class="mk-create-clinic__join-hint">
              Já existe uma conta desta empresa aqui no MedKit.
            </span>
          </div>
        </div>

        <template v-else>
          <div class="mk-form-grid">
            <FormField
              label="Nome da clínica"
              required
              for="create-clinic-name"
            >
              <q-input
                id="create-clinic-name"
                v-model="createForm.name"
                outlined
                :rules="[requiredField('Informe o nome da clínica')]"
                data-test="create-clinic-name"
              />
            </FormField>
            <FormField
              label="E-mail da empresa"
              required
              for="create-clinic-email"
            >
              <q-input
                id="create-clinic-email"
                v-model="createForm.email"
                outlined
                type="email"
                :rules="[
                  requiredField('Informe o e-mail da empresa'),
                  validEmail
                ]"
                data-test="create-clinic-email"
              />
            </FormField>
            <FormField label="Telefone" optional for="create-clinic-phone">
              <q-input
                id="create-clinic-phone"
                v-model="createForm.phone"
                outlined
                type="tel"
                data-test="create-clinic-phone"
                @update:model-value="onPhoneInput"
              />
            </FormField>
            <FormField label="CEP" optional for="create-clinic-zip">
              <q-input
                id="create-clinic-zip"
                v-model="createForm.address.zip"
                outlined
                inputmode="numeric"
                class="mk-num"
                data-test="create-clinic-zip"
                @update:model-value="onZipInput"
              />
            </FormField>
          </div>

          <p class="mk-eyebrow mk-create-clinic__section">Endereço</p>

          <div class="mk-form-grid">
            <FormField
              label="Rua"
              for="create-clinic-street"
              class="mk-form-grid__full"
            >
              <q-input
                id="create-clinic-street"
                v-model="createForm.address.street"
                outlined
                data-test="create-clinic-street"
              />
            </FormField>
            <FormField label="Número" for="create-clinic-number">
              <q-input
                id="create-clinic-number"
                v-model="createForm.address.number"
                outlined
                data-test="create-clinic-number"
              />
            </FormField>
            <FormField label="Complemento" for="create-clinic-complement">
              <q-input
                id="create-clinic-complement"
                v-model="createForm.address.complement"
                outlined
                data-test="create-clinic-complement"
              />
            </FormField>
            <FormField label="Bairro" for="create-clinic-district">
              <q-input
                id="create-clinic-district"
                v-model="createForm.address.district"
                outlined
                data-test="create-clinic-district"
              />
            </FormField>
            <FormField label="Cidade" for="create-clinic-city">
              <q-input
                id="create-clinic-city"
                v-model="createForm.address.city"
                outlined
                data-test="create-clinic-city"
              />
            </FormField>
            <FormField label="Estado (UF)" for="create-clinic-state">
              <q-input
                id="create-clinic-state"
                v-model="createForm.address.state"
                outlined
                maxlength="2"
                data-test="create-clinic-state"
              />
            </FormField>
          </div>
        </template>
      </q-form>

      <template v-if="!foundClinic" #footer-hint>
        Você entra como proprietário
      </template>

      <template #actions>
        <q-btn
          flat
          class="mk-btn-secondary"
          label="Cancelar"
          @click="openModel = false"
        />
        <q-btn
          v-if="foundClinic"
          color="primary"
          label="Vincular-se"
          icon="sym_o_link"
          :loading="linkingClinic"
          data-test="submit-link-clinic"
          @click="submitLinkClinic"
        />
        <q-btn
          v-else
          color="primary"
          label="Criar clínica"
          type="submit"
          form="create-clinic-form"
          :loading="creatingClinic"
          data-test="submit-create-clinic"
        />
      </template>
    </AppDialogShell>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useQuasar } from "quasar";
import AppDialogShell from "@/components/ui/AppDialogShell.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import FormField from "@/components/ui/FormField.vue";
import { useSheetDialog } from "@/composables/useSheetDialog";
import services from "@/services";
import { useClinicStore } from "@/stores/clinic";
import { errorCodeOf } from "@/utils/api-error";
import { formatDocument, stripDocumentFormatting } from "@/utils/validators";
import type { IAddress, IClinic, ICreateClinic } from "@/interfaces/clinic";

defineOptions({ name: "CreateClinicDialog" });

type ValidationRule = (value: unknown) => true | string;

const openModel = defineModel<boolean>({ required: true });

const emit = defineEmits<{ (e: "created"): void }>();

const $q = useQuasar();
const clinicStore = useClinicStore();
const { sheetProps } = useSheetDialog();

const lookingUp = ref(false);
const lookupError = ref<string | null>(null);
const creatingClinic = ref(false);
const linkingClinic = ref(false);
/** Clínica local encontrada pelo CNPJ (caminho "vincular-se a clínica"). */
const foundClinic = ref<IClinic | null>(null);
/** A busca na Receita preencheu o formulário (mostra a faixa de confirmação). */
const lookupFilled = ref(false);

interface ICreateClinicFormAddress {
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  zip: string;
}

const createForm = reactive({
  cnpjf: "",
  name: "",
  email: "",
  phone: "",
  address: {
    street: "",
    number: "",
    complement: "",
    district: "",
    city: "",
    state: "",
    zip: ""
  } as ICreateClinicFormAddress & Partial<IAddress>
});

const cnpjDigits = computed(() => stripDocumentFormatting(createForm.cnpjf));

/** Aplica a máscara de CNPJ com até 14 dígitos e limpa erros de lookup. */
function onCnpjInput(value: unknown): void {
  createForm.cnpjf = formatDocument(String(value ?? ""));
  lookupError.value = null;
  foundClinic.value = null;
  lookupFilled.value = false;
}

function onPhoneInput(value: unknown): void {
  createForm.phone = String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{4,5})(\d{0,4})$/, "$1-$2");
}

function onZipInput(value: unknown): void {
  createForm.address.zip = String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 8)
    .replace(/^(\d{5})(\d{1,3})$/, "$1-$2");
}

function requiredField(message: string): ValidationRule {
  return value => (value && String(value).trim().length > 0 ? true : message);
}

function validCnpj(value: unknown): true | string {
  return stripDocumentFormatting(String(value ?? "")).length === 14
    ? true
    : "CNPJ deve ter 14 dígitos";
}

function validEmail(value: unknown): true | string {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim())
    ? true
    : "E-mail inválido";
}

/**
 * Lookup CNPJ-first: primeiro consultamos o próprio Medkit — se a clínica
 * já existe, oferecemos o vínculo direto; se não, continuamos no fluxo de
 * criação preenchendo os dados pela Receitaws.
 */
async function lookupCnpjData(): Promise<void> {
  if (cnpjDigits.value.length !== 14) {
    lookupError.value = "Informe os 14 dígitos do CNPJ.";
    return;
  }

  lookingUp.value = true;
  lookupError.value = null;
  foundClinic.value = null;
  lookupFilled.value = false;

  try {
    if (await findLocalClinic()) return;
    await fillFromReceita();
  } finally {
    lookingUp.value = false;
  }
}

/** true quando a clínica já existe no MedKit (ou a busca falhou de vez). */
async function findLocalClinic(): Promise<boolean> {
  try {
    foundClinic.value = await services.clinics.findClinicByCnpj(
      cnpjDigits.value
    );
    return true;
  } catch (error) {
    // Clínica desconhecida no Medkit: segue para a Receitaws (criação).
    if (errorCodeOf(error) === "CLINIC_NOT_FOUND") return false;
    lookupError.value = lookupErrorMessage(error);
    return true;
  }
}

async function fillFromReceita(): Promise<void> {
  try {
    const data = await services.clinics.lookupCnpj(cnpjDigits.value);

    if (data.name) createForm.name = data.name;
    if (data.email) createForm.email = data.email;
    if (data.phone) onPhoneInput(data.phone);
    if (data.address) {
      createForm.address.street = data.address.street ?? "";
      createForm.address.number = data.address.number ?? "";
      createForm.address.complement = data.address.complement ?? "";
      createForm.address.district = data.address.district ?? "";
      createForm.address.city = data.address.city ?? "";
      createForm.address.state = data.address.state ?? "";
      onZipInput(data.address.zip ?? "");
    }
    lookupFilled.value = true;
  } catch (error) {
    lookupError.value = lookupErrorMessage(error);
  }
}

function lookupErrorMessage(error: unknown): string {
  const code = errorCodeOf(error);
  if (code === "CNPJ_NOT_FOUND")
    return "CNPJ não encontrado na base da Receitaws.";
  if (code === "CNPJ_LOOKUP_RATE_LIMITED")
    return "Muitas consultas em sequência. Aguarde um instante e tente novamente.";
  if (code === "CNPJ_INVALID") return "Informe os 14 dígitos do CNPJ.";
  return "Não foi possível consultar o CNPJ agora. Tente novamente ou preencha manualmente.";
}

/** Vínculo direto à clínica local encontrada (membership ativa + entrar). */
async function submitLinkClinic(): Promise<void> {
  if (!foundClinic.value) return;
  linkingClinic.value = true;
  try {
    await clinicStore.linkToClinic(foundClinic.value.id);
    openModel.value = false;
    emit("created");
  } catch (error) {
    $q.notify({
      type: "negative",
      message:
        errorCodeOf(error) === "MEMBER_ALREADY_LINKED"
          ? "Você já está vinculado a esta clínica."
          : "Não foi possível vincular a esta clínica agora.",
      timeout: 3000
    });
  } finally {
    linkingClinic.value = false;
  }
}

function resetForm(): void {
  createForm.cnpjf = "";
  createForm.name = "";
  createForm.email = "";
  createForm.phone = "";
  createForm.address = {
    street: "",
    number: "",
    complement: "",
    district: "",
    city: "",
    state: "",
    zip: ""
  } as ICreateClinicFormAddress & Partial<IAddress>;
  lookupError.value = null;
  lookupFilled.value = false;
  creatingClinic.value = false;
  linkingClinic.value = false;
  foundClinic.value = null;
}

async function submitCreateClinic(): Promise<void> {
  creatingClinic.value = true;
  try {
    const payload: ICreateClinic = {
      name: createForm.name.trim(),
      cnpjf: cnpjDigits.value,
      email: createForm.email.trim()
    };

    const digits = createForm.phone.replace(/\D/g, "");
    if (digits) payload.phone = digits;

    if (createForm.address.street) {
      payload.address = {
        street: createForm.address.street.trim(),
        number: createForm.address.number.trim() || null,
        complement: createForm.address.complement.trim() || null,
        district: createForm.address.district.trim() || null,
        city: createForm.address.city.trim() || null,
        state: createForm.address.state.trim().toUpperCase() || null,
        zip: createForm.address.zip.replace(/\D/g, "") || null
      };
    }

    await clinicStore.createClinic(payload);
    openModel.value = false;
    emit("created");
  } catch {
    $q.notify({
      type: "negative",
      message: "Ocorreu um erro ao criar a clínica.",
      timeout: 3000
    });
  } finally {
    creatingClinic.value = false;
  }
}
</script>

<style scoped lang="scss">
.mk-create-clinic {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-create-clinic__lookup {
  display: flex;
  align-items: flex-start;
  gap: 10px;

  > .q-btn {
    flex: none;
    min-height: 44px;
  }
}

.mk-create-clinic__cnpj {
  flex: 1 1 auto;
}

.mk-create-clinic__error {
  margin: 0;
  font-size: 13px;
  color: var(--mk-tile-text);
}

.mk-create-clinic__found {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 14px;
  border-radius: var(--mk-radius-sm);
  background: var(--mk-sage-soft);
  color: #2e4f38;
  font-size: 14px;
  font-weight: 600;
}

.mk-create-clinic__section {
  margin: 4px 0 0;
}

.mk-create-clinic__join {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px;
  border-radius: var(--mk-radius-md);
  background: var(--mk-sand);
  border: 1px solid var(--mk-line);
}

.mk-create-clinic__join-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mk-create-clinic__join-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-create-clinic__join-cnpj,
.mk-create-clinic__join-hint {
  font-size: 13px;
  color: var(--mk-muted);
}
</style>
