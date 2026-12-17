<template>
  <section class="mk-landing-cta" aria-labelledby="landing-cta-title">
    <div class="mk-landing-cta__card">
      <h2 id="landing-cta-title" class="mk-landing-cta__title mk-serif">
        Pronto para organizar sua clínica?
      </h2>
      <p class="mk-landing-cta__lead">
        Comece hoje mesmo e tenha pacientes, agenda e faturamento em um só
        lugar.
      </p>
      <div class="mk-landing-cta__actions">
        <q-btn
          color="primary"
          size="lg"
          label="Criar conta grátis"
          data-test="landing-signup-cta"
          :to="{ path: '/login', query: { tab: 'create' } }"
        />
        <q-btn
          flat
          size="lg"
          class="mk-btn-secondary"
          label="Falar com a gente"
          href="mailto:contato@medkit.com.br"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: "LandingCta" });
</script>

<style scoped lang="scss">
.mk-landing-cta {
  max-width: 1200px;
  margin: 0 auto;
  padding: 80px 28px;
}

.mk-landing-cta__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 56px 32px;
  border-radius: 24px;
  background: var(--mk-sage-soft);
  text-align: center;
}

.mk-landing-cta__title {
  margin: 0;
  font-size: 40px;
  line-height: 1.1;
  color: var(--mk-ink);
}

.mk-landing-cta__lead {
  margin: 0;
  max-width: 520px;
  font-size: 17px;
  color: var(--mk-graphite);
}

.mk-landing-cta__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 8px;
}

@media (max-width: 899px) {
  .mk-landing-cta {
    padding: 48px 18px;
  }

  .mk-landing-cta__card {
    padding: 40px 20px;
  }

  .mk-landing-cta__title {
    font-size: 30px;
  }

  .mk-landing-cta__actions .q-btn {
    flex: 1 1 100%;
  }
}
</style>
