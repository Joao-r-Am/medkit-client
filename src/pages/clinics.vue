<template>
  <!--
    Fora do layout do app (como no design): quem chega aqui normalmente ainda
    não tem clínica ativa, e o menu lateral ficaria vazio.
  -->
  <div class="mk-clinics">
    <header class="mk-clinics__topbar">
      <BrandMark tone="dark" />

      <div class="mk-clinics__topbar-actions">
        <q-btn
          v-if="hasActiveClinic"
          flat
          class="mk-btn-secondary"
          icon="sym_o_arrow_back"
          label="Voltar ao painel"
          data-test="back-to-app"
          @click="router.push('/')"
        />
        <span class="mk-clinics__user">
          <AvatarInitials
            :name="userName"
            :letters="1"
            :size="34"
            variant="shell"
          />
          <span class="mk-clinics__user-name">{{ userName }}</span>
        </span>
        <q-btn
          flat
          icon="sym_o_logout"
          label="Sair"
          class="text-graphite"
          data-test="clinics-logout"
          @click="logout"
        />
      </div>
    </header>

    <main class="mk-clinics__main">
      <div class="mk-clinics__intro">
        <div class="mk-clinics__intro-text">
          <h1 class="mk-clinics__title mk-serif">
            {{ firstName ? `Olá, ${firstName}` : "Olá" }}
          </h1>
          <p class="mk-clinics__lead">
            Escolha uma clínica para continuar. Você pode alternar entre elas a
            qualquer momento pelo topo da tela.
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

      <p v-if="userEmail" class="mk-clinics__footnote">
        Esperando um convite? Peça ao administrador da clínica para enviar pelo
        e-mail <strong>{{ userEmail }}</strong
        >.
      </p>
    </main>

    <CreateClinicDialog v-model="createDialogOpen" @created="onClinicCreated" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import ClinicMembershipList from "@/components/clinics/ClinicMembershipList.vue";
import CreateClinicDialog from "@/components/clinics/CreateClinicDialog.vue";
import BrandMark from "@/components/layout/BrandMark.vue";
import AvatarInitials from "@/components/ui/AvatarInitials.vue";
import { useSession } from "@/composables/useSession";
import { useClinicStore } from "@/stores/clinic";
import { useUserStore } from "@/stores/user";

defineOptions({ name: "ClinicsPage" });

const router = useRouter();
const clinicStore = useClinicStore();
const userStore = useUserStore();
const { userName, hasActiveClinic, logout } = useSession();

const createDialogOpen = ref(false);

const firstName = computed(() => {
  const name = userStore.state.currentUser.name;
  return typeof name === "string" ? (name.trim().split(/\s+/)[0] ?? "") : "";
});
const userEmail = computed(() => {
  const email = userStore.state.currentUser.email;
  return typeof email === "string" ? email : "";
});

/** A store já seleciona a clínica recém-criada; vai direto para a Home. */
async function onClinicCreated(): Promise<void> {
  void clinicStore.fetchMyClinics(true);
  await router.push("/");
}
</script>

<style scoped lang="scss">
.mk-clinics {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--mk-ivory);
}

.mk-clinics__topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding: 14px 28px;
  background: #fff;
  border-bottom: 1px solid #ede3d2;
}

.mk-clinics__topbar-actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.mk-clinics__user {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.mk-clinics__user-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--mk-ink);
}

.mk-clinics__main {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 40px 28px 56px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.mk-clinics__intro {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 16px;

  > .q-btn {
    margin-left: auto;
  }
}

.mk-clinics__intro-text {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 620px;
}

.mk-clinics__title {
  margin: 0;
  font-size: 38px;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-clinics__lead {
  margin: 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--mk-graphite);
}

.mk-clinics__footnote {
  margin: 0;
  font-size: 14px;
  color: var(--mk-graphite);

  strong {
    color: var(--mk-ink);
  }
}

@media (max-width: 899px) {
  .mk-clinics__topbar {
    padding: 12px 16px;
  }

  .mk-clinics__user-name {
    display: none;
  }

  .mk-clinics__main {
    padding: 24px 16px 40px;
  }

  .mk-clinics__title {
    font-size: 30px;
  }

  .mk-clinics__intro > .q-btn {
    width: 100%;
    margin-left: 0;
  }
}
</style>
