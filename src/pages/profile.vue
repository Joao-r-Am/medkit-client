<template>
  <AppLayout title="Meu perfil">
    <div class="mk-profile">
      <header class="mk-profile__head">
        <AvatarInitials
          :name="fullName"
          :letters="1"
          :size="64"
          variant="shell"
        />
        <div class="mk-profile__identity">
          <h1 class="mk-profile__name mk-serif">{{
            fullName || "Sua conta"
          }}</h1>
          <p class="mk-profile__meta">
            <span v-if="email">{{ email }}</span>
            <span v-if="memberSince"> · membro desde {{ memberSince }}</span>
          </p>
        </div>
        <SoonFeature class="mk-profile__edit">
          <q-btn
            class="mk-btn-secondary"
            icon="sym_o_edit"
            label="Editar perfil"
          />
        </SoonFeature>
      </header>

      <q-tabs
        v-model="activeTab"
        no-caps
        align="left"
        active-color="primary"
        indicator-color="primary"
        class="mk-profile__tabs"
        data-test="profile-tabs"
      >
        <q-tab name="account" label="Perfil" />
        <q-tab name="clinics" label="Clínicas" />
        <q-tab name="security" label="Segurança" />
      </q-tabs>

      <!-- Aba Perfil -->
      <div v-if="activeTab === 'account'" class="mk-profile__grid">
        <section
          class="mk-profile-card mk-surface"
          aria-labelledby="profile-account"
        >
          <h2 id="profile-account" class="mk-profile-card__title">
            Dados da conta
          </h2>
          <dl class="mk-profile-fields">
            <div v-for="field in accountFields" :key="field.label">
              <dt>{{ field.label }}</dt>
              <dd :class="{ 'mk-num': field.numeric }">
                {{ field.value || "—" }}
              </dd>
            </div>
          </dl>
        </section>

        <div class="mk-profile__side">
          <section
            class="mk-profile-card mk-surface"
            aria-labelledby="profile-active-clinic"
            data-test="profile-active-clinic"
          >
            <h2 id="profile-active-clinic" class="mk-profile-card__title">
              Clínica ativa
            </h2>
            <template v-if="activeClinic">
              <div class="mk-profile-clinic">
                <AvatarInitials
                  :name="activeClinicName"
                  :size="44"
                  shape="square"
                  variant="sage"
                />
                <div class="mk-profile-clinic__text">
                  <strong>{{ activeClinicName }}</strong>
                  <span v-if="activeClinic.cnpjf" class="mk-num">
                    CNPJ {{ formatDocument(activeClinic.cnpjf) }}
                  </span>
                </div>
              </div>
              <div class="mk-profile-clinic__tags">
                <RoleTag
                  v-for="role in activeRoles"
                  :key="role.id"
                  :role="role.name"
                />
                <span class="mk-pill mk-pill--sage">Ativa</span>
              </div>
            </template>
            <p v-else class="mk-profile-card__empty">
              Nenhuma clínica ativa —
            </p>
            <q-btn
              class="mk-btn-secondary"
              icon="sym_o_swap_horiz"
              :label="activeClinic ? 'Trocar de clínica' : 'Escolher clínica'"
              data-test="profile-switch-clinic"
              @click="router.push('/clinics')"
            />
          </section>

          <section
            class="mk-profile-card mk-surface"
            aria-labelledby="profile-preferences"
          >
            <h2 id="profile-preferences" class="mk-profile-card__title">
              Preferências
            </h2>
            <SoonFeature block>
              <div class="mk-profile-prefs">
                <q-toggle
                  v-for="preference in PREFERENCES"
                  :key="preference"
                  :model-value="false"
                  :label="preference"
                  disable
                />
              </div>
            </SoonFeature>
          </section>
        </div>
      </div>

      <!-- Aba Clínicas -->
      <section
        v-else-if="activeTab === 'clinics'"
        class="mk-profile__clinics"
        aria-labelledby="profile-clinics"
      >
        <div class="mk-profile__clinics-head">
          <div>
            <h2 id="profile-clinics" class="mk-profile-card__title">
              Minhas clínicas
            </h2>
            <p class="mk-profile-card__hint">
              Clínicas nas quais você tem vínculo.
            </p>
          </div>
          <q-btn
            color="primary"
            icon="sym_o_add_business"
            label="Criar clínica"
            data-test="open-create-clinic"
            @click="createDialogOpen = true"
          />
        </div>
        <ClinicMembershipList @create="createDialogOpen = true" />
      </section>

      <!-- Aba Segurança -->
      <section
        v-else
        class="mk-profile-card mk-surface mk-profile__security"
        aria-labelledby="profile-security"
      >
        <h2 id="profile-security" class="mk-profile-card__title">Segurança</h2>
        <div v-for="item in SECURITY" :key="item.title" class="mk-profile-row">
          <div class="mk-profile-row__text">
            <strong>{{ item.title }}</strong>
            <span>{{ item.hint }}</span>
          </div>
          <SoonFeature>
            <q-btn class="mk-btn-secondary" :label="item.action" />
          </SoonFeature>
        </div>
      </section>

      <CreateClinicDialog v-model="createDialogOpen" @created="refreshList" />
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import ClinicMembershipList from "@/components/clinics/ClinicMembershipList.vue";
import CreateClinicDialog from "@/components/clinics/CreateClinicDialog.vue";
import AppLayout from "@/components/layout/AppLayout.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import RoleTag from "@/components/ui/RoleTag.vue";
import SoonFeature from "@/components/ui/SoonFeature.vue";
import { EspecialtyAreaList } from "@/interfaces/users";
import { useClinicStore } from "@/stores/clinic";
import { useUserStore } from "@/stores/user";
import { formatPhone } from "@/utils/format";
import { formatDocument } from "@/utils/validators";

defineOptions({ name: "ProfilePage" });

type Tab = "account" | "clinics" | "security";
const TABS: Tab[] = ["account", "clinics", "security"];

const PREFERENCES = [
  "Avisos de agendamento por e-mail",
  "Resumo do dia às 07:00",
  "Novidades do MedKit"
];

const SECURITY = [
  {
    title: "Senha",
    hint: "Troque a senha usada para entrar no MedKit.",
    action: "Alterar senha"
  },
  {
    title: "Sessões conectadas",
    hint: "Encerre o acesso em outros computadores e celulares.",
    action: "Encerrar as outras"
  }
];

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const clinicStore = useClinicStore();

const createDialogOpen = ref(false);

/** A aba vive na URL (`?tab=clinics`), então dá para linkar direto nela. */
const activeTab = computed<Tab>({
  get: () => {
    const tab = route.query?.tab;
    return TABS.includes(tab as Tab) ? (tab as Tab) : "account";
  },
  set: tab => {
    void router.replace({
      path: "/profile",
      query: tab === "account" ? {} : { tab }
    });
  }
});

const user = computed(() => userStore.state.currentUser);

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const fullName = computed(() =>
  [text(user.value.name), text(user.value.lastname)].filter(Boolean).join(" ")
);
const email = computed(() => text(user.value.email));

const memberSince = computed(() => {
  const raw = text(user.value.created_at) || text(user.value.createdAt);
  const date = raw ? new Date(raw) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric"
  })
    .format(date)
    .replace(/\.? de /, "/")
    .replace(".", "");
});

const specialty = computed(() => {
  const value = text(user.value.especialty_area);
  return EspecialtyAreaList.find(area => area.value === value)?.name ?? value;
});

const accountFields = computed(() => [
  { label: "Nome", value: fullName.value },
  { label: "E-mail", value: email.value },
  {
    label: "CPF / CNPJ",
    value: text(user.value.cnpjf) ? formatDocument(text(user.value.cnpjf)) : "",
    numeric: true
  },
  {
    label: "Telefone",
    value: formatPhone(text(user.value.phone)),
    numeric: true
  },
  { label: "Área de especialidade", value: specialty.value }
]);

const activeClinic = computed(
  () => clinicStore.state.activeContext?.clinic ?? null
);
const activeClinicName = computed(
  () => activeClinic.value?.clinic_name || activeClinic.value?.name || "Clínica"
);
const activeRoles = computed(
  () => clinicStore.state.activeContext?.roles ?? []
);

/** Pós-criação: a store já entra na clínica criada — atualiza a lista e vai para a Home. */
function refreshList(): void {
  void clinicStore.fetchMyClinics(true);
  void router.push("/");
}
</script>

<style scoped lang="scss">
.mk-profile {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.mk-profile__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
}

.mk-profile__identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.mk-profile__name {
  margin: 0;
  font-size: 30px;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-profile__meta {
  margin: 0;
  font-size: 14px;
  color: var(--mk-graphite);
  overflow-wrap: anywhere;
}

.mk-profile__edit {
  margin-left: auto;
}

.mk-profile__tabs {
  border-bottom: 1px solid var(--mk-line);
  color: var(--mk-graphite);

  :deep(.q-tab) {
    min-height: 44px;
    padding: 0 16px;
    font-weight: 600;
  }
}

.mk-profile__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(280px, 1fr);
  gap: 20px;
  align-items: start;
}

.mk-profile__side {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.mk-profile-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 22px;
  border-radius: 18px;
  border-color: #ede3d2;
}

.mk-profile-card__title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-profile-card__hint,
.mk-profile-card__empty {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--mk-graphite);
}

.mk-profile-fields {
  width: 100%;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 18px 24px;

  div {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  dt {
    font-size: 13px;
    font-weight: 600;
    color: var(--mk-muted);
  }

  dd {
    margin: 0;
    font-size: 15px;
    color: var(--mk-ink);
    overflow-wrap: anywhere;
  }
}

.mk-profile-clinic {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mk-profile-clinic__text {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 16px;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

.mk-profile-clinic__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mk-profile-prefs {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mk-profile__clinics {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-profile__clinics-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.mk-profile__security {
  align-items: stretch;
  max-width: 760px;
}

.mk-profile-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid #f3ecde;
}

.mk-profile-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 15px;
    color: var(--mk-ink);
  }

  span {
    font-size: 14px;
    color: var(--mk-graphite);
  }
}

@media (max-width: 899px) {
  .mk-profile__grid {
    grid-template-columns: 1fr;
  }

  .mk-profile__name {
    font-size: 24px;
  }

  .mk-profile__edit {
    margin-left: 0;
  }
}
</style>
