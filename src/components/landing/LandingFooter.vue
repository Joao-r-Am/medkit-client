<template>
  <footer class="mk-landing-footer">
    <div class="mk-landing-footer__inner">
      <div class="mk-landing-footer__brand">
        <BrandMark />
        <p>Gestão para clínicas e profissionais da saúde.</p>
      </div>

      <nav class="mk-landing-footer__column" aria-label="Produto">
        <span class="mk-landing-footer__heading">Produto</span>
        <a
          v-for="item in LANDING_NAV"
          :key="item.id"
          :href="`#${item.id}`"
          @click.prevent="scrollToSection(item.id)"
        >
          {{ item.label }}
        </a>
      </nav>

      <nav class="mk-landing-footer__column" aria-label="Conta">
        <span class="mk-landing-footer__heading">Conta</span>
        <router-link to="/login">Acessar</router-link>
        <router-link :to="{ path: '/login', query: { tab: 'create' } }">
          Criar conta
        </router-link>
      </nav>

      <nav class="mk-landing-footer__column" aria-label="Suporte">
        <span class="mk-landing-footer__heading">Suporte</span>
        <a href="mailto:contato@medkit.com.br">contato@medkit.com.br</a>
      </nav>
    </div>

    <p class="mk-landing-footer__legal">
      © {{ year }} MedKit. Todos os direitos reservados.
    </p>
  </footer>
</template>

<script setup lang="ts">
import BrandMark from "@/components/layout/BrandMark.vue";
import { LANDING_NAV } from "./landing-content";
import { scrollToSection } from "./scroll-to-section";

defineOptions({ name: "LandingFooter" });

const year = new Date().getFullYear();
</script>

<style scoped lang="scss">
.mk-landing-footer {
  background: var(--mk-shell);
  color: var(--mk-shell-text);
}

.mk-landing-footer__inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 56px 28px 32px;
  display: grid;
  grid-template-columns: 2fr repeat(3, 1fr);
  gap: 32px;
}

.mk-landing-footer__brand p {
  margin: 14px 0 0;
  max-width: 280px;
  font-size: 14px;
}

.mk-landing-footer__column {
  display: flex;
  flex-direction: column;
  gap: 10px;

  a {
    font-size: 14px;
    color: var(--mk-shell-text);
    text-decoration: none;

    &:hover {
      color: #fbf6ec;
    }
  }
}

.mk-landing-footer__heading {
  font-size: 13px;
  font-weight: 700;
  color: #fbf6ec;
}

.mk-landing-footer__legal {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px 28px 32px;
  border-top: 1px solid #33281f;
  font-size: 13px;
  color: #8a7867;
}

@media (max-width: 899px) {
  .mk-landing-footer__inner {
    grid-template-columns: 1fr 1fr;
    padding: 40px 18px 24px;
  }

  .mk-landing-footer__brand {
    grid-column: 1 / -1;
  }

  .mk-landing-footer__legal {
    padding: 18px;
  }
}
</style>
