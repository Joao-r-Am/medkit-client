<template>
  <AppLayout title="Configurações">
    <div class="mk-settings">
      <PageHeader
        title="Configurações"
        :subtitle="`Tudo o que vale para a ${clinicName}. Quem não é administrador só visualiza.`"
      />

      <div class="mk-settings__layout">
        <nav class="mk-settings__nav" aria-label="Seções das configurações">
          <button
            v-for="section in SECTIONS"
            :key="section.id"
            type="button"
            class="mk-settings__nav-item"
            :class="{ 'mk-settings__nav-item--active': current === section.id }"
            :aria-current="current === section.id ? 'true' : undefined"
            :data-test="`settings-nav-${section.id}`"
            @click="goTo(section.id)"
          >
            <q-icon :name="section.icon" size="20px" />
            <span>{{ section.label }}</span>
            <SoonBadge v-if="section.soon" />
          </button>
        </nav>

        <div class="mk-settings__sections">
          <!-- Dados da clínica -->
          <section
            id="settings-clinic"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-clinic-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-clinic-title">Dados da clínica</h2>
                <p> Aparecem no link de agendamento enviado ao paciente. </p>
              </div>
              <SoonFeature>
                <q-btn color="primary" label="Salvar alterações" />
              </SoonFeature>
            </header>

            <div v-if="loading" class="mk-form-grid">
              <q-skeleton v-for="n in 4" :key="n" type="rect" height="64px" />
            </div>

            <p
              v-else-if="loadError"
              class="mk-settings-card__error"
              role="alert"
              data-test="settings-error"
            >
              {{ loadError }}
              <q-btn
                flat
                dense
                color="primary"
                label="Tentar novamente"
                @click="loadClinic"
              />
            </p>

            <template v-else>
              <div class="mk-settings-logo">
                <AvatarInitials
                  :name="clinicName"
                  :size="56"
                  shape="square"
                  variant="sage"
                />
                <div>
                  <strong>Logo da clínica</strong>
                  <span>PNG ou SVG, até 2 MB</span>
                </div>
                <SoonFeature>
                  <q-btn class="mk-btn-secondary" label="Enviar logo" />
                </SoonFeature>
              </div>

              <div class="mk-form-grid" data-test="settings-clinic-fields">
                <FormField
                  v-for="field in clinicFields"
                  :key="field.id"
                  :label="field.label"
                  :for="field.id"
                >
                  <q-input
                    :id="field.id"
                    :model-value="field.value"
                    outlined
                    readonly
                    :class="{ 'mk-num': field.numeric }"
                  />
                </FormField>
              </div>
            </template>
          </section>

          <!-- Horários -->
          <section
            id="settings-hours"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-hours-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-hours-title">Horários de atendimento</h2>
                <p
                  >Define quais faixas o paciente enxerga no link de
                  agendamento.</p
                >
              </div>
            </header>
            <SoonFeature block>
              <ul class="mk-settings-hours">
                <li v-for="day in HOURS" :key="day.label">
                  <span>{{ day.label }}</span>
                  <span class="mk-num">{{ day.value }}</span>
                </li>
              </ul>
            </SoonFeature>
          </section>

          <!-- Agendamento online -->
          <section
            id="settings-online"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-online-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-online-title">Agendamento online</h2>
                <p>
                  Cada link de convite tem validade e só oferece os horários
                  livres do profissional escolhido.
                </p>
              </div>
            </header>
            <div class="mk-settings-card__actions">
              <q-btn
                v-if="can('scheduling_invites.write')"
                color="primary"
                icon="sym_o_link"
                label="Gerar link"
                data-test="settings-invite"
                @click="openInvite"
              />
              <SoonFeature>
                <q-btn class="mk-btn-secondary" label="Editar regras" />
              </SoonFeature>
            </div>
          </section>

          <!-- Notificações -->
          <section
            id="settings-notifications"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-notifications-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-notifications-title">
                  Notificações e WhatsApp
                </h2>
                <p>Confirmações e lembretes enviados ao paciente.</p>
              </div>
              <SoonBadge />
            </header>
          </section>

          <!-- Equipe -->
          <section
            id="settings-team"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-team-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-team-title">Equipe e permissões</h2>
                <p>
                  Convide pessoas por e-mail e defina o papel de cada uma:
                  administrador, operador ou profissional.
                </p>
              </div>
            </header>
            <div v-if="can('team.read')" class="mk-settings-card__actions">
              <q-btn
                class="mk-btn-secondary"
                icon="sym_o_group"
                label="Abrir equipe"
                data-test="settings-team"
                @click="router.push('/team')"
              />
            </div>
          </section>

          <!-- Financeiro -->
          <section
            id="settings-billing"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-billing-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-billing-title">Financeiro</h2>
                <p>Formas de pagamento, notas fiscais e convênios.</p>
              </div>
              <SoonBadge />
            </header>
          </section>

          <!-- LGPD -->
          <section
            id="settings-privacy"
            class="mk-settings-card mk-surface"
            aria-labelledby="settings-privacy-title"
          >
            <header class="mk-settings-card__head">
              <div>
                <h2 id="settings-privacy-title">Privacidade e LGPD</h2>
                <p
                  >Termo de consentimento e exportação dos dados do paciente.</p
                >
              </div>
              <SoonBadge />
            </header>
          </section>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import AppLayout from "@/components/layout/AppLayout.vue";
import ModalInviteCreate from "@/components/modals/ModalInviteCreate.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import FormField from "@/components/ui/FormField.vue";
import PageHeader from "@/components/ui/PageHeader.vue";
import SoonBadge from "@/components/ui/SoonBadge.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import { useSession } from "@/composables/useSession";
import type { IClinic } from "@/interfaces/clinic";
import services from "@/services";
import { subscribe } from "@/services/clinic-lifecycle";
import { useClinicStore } from "@/stores/clinic";
import { formatPhone } from "@/utils/format";
import { formatDocument } from "@/utils/validators";

defineOptions({ name: "SettingsPage" });

const SECTIONS = [
  { id: "settings-clinic", label: "Dados da clínica", icon: "sym_o_domain" },
  {
    id: "settings-hours",
    label: "Horários de atendimento",
    icon: "sym_o_schedule",
    soon: true
  },
  { id: "settings-online", label: "Agendamento online", icon: "sym_o_link" },
  {
    id: "settings-notifications",
    label: "Notificações e WhatsApp",
    icon: "sym_o_notifications",
    soon: true
  },
  { id: "settings-team", label: "Equipe e permissões", icon: "sym_o_group" },
  {
    id: "settings-billing",
    label: "Financeiro",
    icon: "sym_o_payments",
    soon: true
  },
  {
    id: "settings-privacy",
    label: "Privacidade e LGPD",
    icon: "sym_o_shield_person",
    soon: true
  }
];

/** Exemplo do que a seção vai configurar (desabilitada até a API existir). */
const HOURS = [
  { label: "Segunda a sexta", value: "08:00 até 18:00" },
  { label: "Sábado", value: "08:00 até 12:00" },
  { label: "Domingo", value: "Fechado" }
];

const $q = useQuasar();
const router = useRouter();
const clinicStore = useClinicStore();
const { can, activeClinicName } = useSession();

const clinic = ref<IClinic | null>(null);
const loading = ref(true);
const loadError = ref("");
const current = ref(SECTIONS[0]!.id);

const clinicName = computed(
  () =>
    clinic.value?.clinic_name || clinic.value?.name || activeClinicName.value
);

const clinicFields = computed(() => {
  const data = clinic.value;
  return [
    { id: "settings-name", label: "Nome da clínica", value: clinicName.value },
    {
      id: "settings-cnpj",
      label: "CNPJ",
      value: data?.cnpjf ? formatDocument(data.cnpjf) : "—",
      numeric: true
    },
    {
      id: "settings-email",
      label: "E-mail da empresa",
      value: data?.email || "—"
    },
    {
      id: "settings-phone",
      label: "Telefone",
      value: formatPhone(data?.phone) || "—",
      numeric: true
    },
    { id: "settings-site", label: "Site", value: data?.site_page || "—" }
  ];
});

async function loadClinic() {
  const clinicId = clinicStore.state.activeContext?.clinic_id;
  if (!clinicId) {
    loading.value = false;
    loadError.value = "Nenhuma clínica ativa.";
    return;
  }
  loading.value = true;
  loadError.value = "";
  try {
    clinic.value = await services.clinics.getClinic(clinicId);
  } catch {
    loadError.value = "Não foi possível carregar os dados da clínica.";
  } finally {
    loading.value = false;
  }
}

function goTo(id: string) {
  current.value = id;
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  target.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start"
  });
}

function openInvite() {
  $q.dialog({
    component: ModalInviteCreate,
    componentProps: { title: "Enviar convite de agendamento" }
  });
}

let unsubscribe: (() => void) | null = null;

onMounted(() => {
  void loadClinic();
  unsubscribe = subscribe(() => {
    clinic.value = null;
    void loadClinic();
  });
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<style scoped lang="scss">
.mk-settings {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.mk-settings__layout {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.mk-settings__nav {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mk-settings__nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--mk-radius-sm);
  background: transparent;
  color: var(--mk-graphite);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;

  > span:not(.mk-soon-badge) {
    flex: 1 1 auto;
  }

  &:hover {
    background: var(--mk-sand);
  }

  &:focus-visible {
    outline: 2px solid var(--mk-sage);
    outline-offset: 2px;
  }

  &--active {
    background: var(--mk-sand);
    color: var(--mk-ink);
  }
}

.mk-settings__sections {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-settings-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px;
  border-radius: 18px;
  border-color: #ede3d2;
  scroll-margin-top: 16px;
}

.mk-settings-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: var(--mk-ink);
  }

  p {
    margin: 4px 0 0;
    max-width: 560px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--mk-graphite);
  }
}

.mk-settings-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.mk-settings-card__error {
  margin: 0;
  font-size: 14px;
  color: var(--mk-tile-text);
}

.mk-settings-logo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;

  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-right: auto;
  }

  strong {
    font-size: 15px;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

.mk-settings-hours {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;

  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid #f3ecde;
    font-size: 14px;
    color: var(--mk-graphite);

    &:last-child {
      border-bottom: 0;
    }
  }
}

@media (max-width: 899px) {
  .mk-settings__layout {
    grid-template-columns: 1fr;
  }

  // Navegação vira uma faixa de atalhos rolável
  .mk-settings__nav {
    position: static;
    flex-direction: row;
    gap: 6px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .mk-settings__nav-item {
    flex: none;
    border: 1px solid var(--mk-line);
    border-radius: 999px;
    white-space: nowrap;
  }
}
</style>
