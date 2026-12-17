<template>
  <section id="inicio" class="mk-hero">
    <div class="mk-hero__inner">
      <div class="mk-hero__copy">
        <span class="mk-eyebrow"
          >Gestão para clínicas e profissionais da saúde</span
        >
        <h1 class="mk-hero__title mk-serif"
          >A clínica inteira em uma tela só</h1
        >
        <p class="mk-hero__lead">
          Pacientes, agenda e faturamento no mesmo lugar. Você cria a conta,
          cadastra a clínica e já começa a marcar — sem planilha paralela e sem
          caderno na recepção.
        </p>
        <div class="mk-hero__actions">
          <q-btn
            color="primary"
            size="lg"
            label="Criar conta grátis"
            data-test="landing-signup-hero"
            :to="{ path: '/login', query: { tab: 'create' } }"
          />
          <q-btn
            flat
            size="lg"
            class="mk-btn-secondary"
            label="Ver como funciona"
            data-test="landing-how-it-works"
            @click="scrollToSection('pacientes')"
          />
        </div>
        <p class="mk-hero__note">
          Uma conta atende várias clínicas, cada uma com sua equipe e seus
          papéis.
        </p>
      </div>

      <figure
        class="mk-hero__day mk-surface mk-surface--float"
        aria-label="Exemplo de agenda do dia"
      >
        <header class="mk-hero__day-head">
          <span class="mk-hero__day-date">{{ LANDING_SAMPLE_DAY.date }}</span>
          <span class="mk-pill mk-pill--sage mk-num"
            >{{ LANDING_SAMPLE_DAY.items.length }} atendimentos</span
          >
        </header>
        <ul class="mk-hero__day-list">
          <li v-for="item in LANDING_SAMPLE_DAY.items" :key="item.time">
            <span class="mk-hero__day-time mk-num">{{ item.time }}</span>
            <span class="mk-hero__day-text">
              <strong>{{ item.patient }}</strong>
              <span>{{ item.detail }}</span>
            </span>
            <StatusChip :status="item.status" />
          </li>
        </ul>
        <figcaption class="mk-hero__day-foot">
          <q-icon name="sym_o_link" size="18px" />
          Link de autoagendamento enviado para 3 pacientes hoje
        </figcaption>
      </figure>
    </div>

    <ul class="mk-hero__pillars">
      <li v-for="pillar in LANDING_PILLARS" :key="pillar.title">
        <span class="mk-hero__pillar-icon">
          <q-icon :name="pillar.icon" size="22px" />
        </span>
        <span>
          <strong>{{ pillar.title }}</strong>
          <span>{{ pillar.description }}</span>
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import StatusChip from "@/components/ui/StatusChip.vue";
import { LANDING_PILLARS, LANDING_SAMPLE_DAY } from "./landing-content";
import { scrollToSection } from "./scroll-to-section";

defineOptions({ name: "LandingHero" });
</script>

<style scoped lang="scss">
.mk-hero {
  max-width: 1200px;
  margin: 0 auto;
  padding: 72px 28px 56px;
  display: flex;
  flex-direction: column;
  gap: 56px;
}

.mk-hero__inner {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 56px;
  align-items: center;
}

.mk-hero__copy {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.mk-hero__title {
  margin: 0;
  font-size: 60px;
  line-height: 1.04;
  color: var(--mk-ink);
}

.mk-hero__lead {
  margin: 0;
  max-width: 540px;
  font-size: 18px;
  line-height: 1.6;
  color: var(--mk-graphite);
}

.mk-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.mk-hero__note {
  margin: 0;
  font-size: 14px;
  color: var(--mk-muted);
}

.mk-hero__day {
  margin: 0;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mk-hero__day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.mk-hero__day-date {
  font-size: 16px;
  font-weight: 700;
  color: var(--mk-ink);
}

.mk-hero__day-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;

  li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 14px;
    align-items: center;
    padding: 12px 14px;
    border-radius: var(--mk-radius-md);
    background: var(--mk-ivory);
    border: 1px solid var(--mk-line);
  }
}

.mk-hero__day-time {
  font-size: 13px;
  font-weight: 600;
  color: var(--mk-graphite);
}

.mk-hero__day-text {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    font-size: 14px;
    color: var(--mk-ink);
  }

  span {
    font-size: 13px;
    color: var(--mk-muted);
  }
}

.mk-hero__day-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--mk-sage-dark);
  font-weight: 600;
}

.mk-hero__pillars {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px;

  li {
    display: flex;
    gap: 14px;
    padding: 20px;
    border-radius: 18px;
    background: var(--mk-sand);

    > span:last-child {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 14px;
      color: var(--mk-graphite);
    }

    strong {
      font-size: 15px;
      color: var(--mk-ink);
    }
  }
}

.mk-hero__pillar-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 12px;
  background: #fff;
  color: var(--mk-sage);
}

@media (max-width: 899px) {
  .mk-hero {
    padding: 40px 18px 40px;
    gap: 40px;
  }

  .mk-hero__inner {
    grid-template-columns: 1fr;
    gap: 32px;
  }

  .mk-hero__title {
    font-size: 40px;
  }

  .mk-hero__actions .q-btn {
    flex: 1 1 100%;
  }

  .mk-hero__day-list li {
    grid-template-columns: 1fr auto;

    .mk-hero__day-time {
      grid-column: 1 / -1;
    }
  }
}
</style>
