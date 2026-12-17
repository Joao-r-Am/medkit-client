<template>
  <!--
    Moldura das telas de entrada (login, criar conta): painel escuro com a
    marca e a mensagem à esquerda, formulário no cartão à direita. Abaixo
    de 900px o painel some e a marca vai para o topo do cartão.
  -->
  <div class="mk-auth" :class="{ 'mk-auth--compact': compact }">
    <aside v-if="!compact" class="mk-auth__aside">
      <a
        href="/auth"
        class="mk-auth__brand"
        @click.prevent="router.push('/auth')"
      >
        <BrandMark />
      </a>

      <div class="mk-auth__message">
        <h2 class="mk-auth__headline mk-serif">{{ headline }}</h2>
        <p v-if="lead" class="mk-auth__lead">{{ lead }}</p>
        <slot name="aside" />
      </div>

      <p class="mk-auth__tagline"
        >Gestão para clínicas e profissionais da saúde</p
      >
    </aside>

    <main class="mk-auth__main">
      <div class="mk-auth__card">
        <a
          v-if="compact"
          href="/auth"
          class="mk-auth__brand mk-auth__brand--compact"
          @click.prevent="router.push('/auth')"
        >
          <BrandMark tone="dark" />
        </a>
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import BrandMark from "@/components/layout/BrandMark.vue";
import { useCompact } from "@/composables/useCompact";

defineOptions({ name: "AuthShell" });

defineProps<{
  headline: string;
  lead?: string;
}>();

const router = useRouter();
const compact = useCompact();
</script>

<style scoped lang="scss">
.mk-auth {
  display: flex;
  min-height: 100vh;
  background: var(--mk-ivory);
}

.mk-auth__aside {
  flex: 0 0 44%;
  max-width: 620px;
  display: flex;
  flex-direction: column;
  gap: 40px;
  padding: 48px 56px;
  background: var(--mk-shell);
  color: #fbf6ec;
}

.mk-auth__brand {
  display: inline-flex;
  align-self: flex-start;
  text-decoration: none;
  border-radius: 10px;

  &:focus-visible {
    outline: 2px solid var(--mk-amber-dot);
    outline-offset: 4px;
  }

  &--compact {
    margin-bottom: 8px;
  }
}

.mk-auth__message {
  margin-top: auto;
  margin-bottom: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.mk-auth__headline {
  margin: 0;
  font-size: 44px;
  line-height: 1.08;
  color: #fbf6ec;
}

.mk-auth__lead {
  margin: 0;
  max-width: 440px;
  font-size: 17px;
  line-height: 1.55;
  color: var(--mk-shell-text);
}

.mk-auth__tagline {
  margin: 0;
  font-size: 13px;
  color: #8a7867;
}

.mk-auth__main {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 32px;
}

.mk-auth__card {
  width: 100%;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.mk-auth--compact {
  .mk-auth__main {
    align-items: flex-start;
    padding: 32px 20px;
  }
}
</style>
