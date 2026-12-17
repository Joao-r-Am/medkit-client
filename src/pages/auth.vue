<template>
  <div class="mk-landing">
    <LandingTopbar />
    <main>
      <LandingHero />
      <LandingFeatureSection
        v-for="section in LANDING_SECTIONS"
        :key="section.id"
        :section="section"
      />
      <LandingCta />
    </main>
    <LandingFooter />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import LandingCta from "@/components/landing/LandingCta.vue";
import LandingFeatureSection from "@/components/landing/LandingFeatureSection.vue";
import LandingFooter from "@/components/landing/LandingFooter.vue";
import LandingHero from "@/components/landing/LandingHero.vue";
import LandingTopbar from "@/components/landing/LandingTopbar.vue";
import { LANDING_SECTIONS } from "@/components/landing/landing-content";
import { useUserStore } from "@/stores/user";

defineOptions({ name: "AuthPage" });

const router = useRouter();
const userStore = useUserStore();

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!)) as { exp: number };
    return payload.exp < Date.now() / 1000;
  } catch {
    return true;
  }
}

// Usuário já autenticado não deve ver a página de apresentação.
onMounted(() => {
  const token = window.localStorage.getItem("token");
  if (token) {
    if (isTokenExpired(token)) {
      window.localStorage.removeItem("token");
      window.localStorage.removeItem("user");
      userStore.cleanCurrentUser();
      return;
    }
    void router.replace("/");
  }
});
</script>

<style scoped lang="scss">
.mk-landing {
  min-height: 100vh;
  background: var(--mk-ivory);
}
</style>
