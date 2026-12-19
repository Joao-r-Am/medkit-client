<template>
  <AuthShell
    :headline="clinicName"
    lead="Agende seu horário em poucos passos, sem precisar de aplicativo."
  >
    <div class="mk-schedule">
      <p class="mk-eyebrow mk-schedule__eyebrow">
        Agendamento online<template v-if="context">
          · {{ context.clinic.name }}</template
        >
      </p>

      <div
        v-if="loading"
        class="mk-schedule__loading"
        data-test="schedule-loading"
      >
        <q-skeleton type="text" width="60%" height="28px" />
        <q-skeleton type="text" width="85%" />
        <q-skeleton type="rect" height="48px" />
        <q-skeleton type="rect" height="44px" />
      </div>

      <div
        v-else-if="fatal"
        class="mk-schedule__fatal"
        data-test="schedule-fatal"
      >
        <q-icon name="sym_o_link_off" size="44px" />
        <h1 class="mk-step-title">Link indisponível</h1>
        <p class="mk-step-lead">{{ fatalMessage }}</p>
        <q-btn
          class="mk-btn-secondary"
          label="Ir para o MedKit"
          @click="goHome"
        />
      </div>

      <SchedulingManage
        v-else-if="appointment && context"
        :token="token"
        :appointment="appointment"
        :clinic="context.clinic"
      />

      <SchedulingBooking
        v-else-if="context"
        :token="token"
        :context="context"
      />
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import SchedulingManage from "@/components/scheduling/SchedulingManage.vue";
import SchedulingBooking from "@/components/scheduling/SchedulingBooking.vue";
import AuthShell from "@/components/auth/AuthShell.vue";
import publicScheduling from "@/services/public-scheduling";
import type {
  SchedulingContext,
  SchedulingContextAppointment
} from "@/interfaces/public-scheduling";

defineOptions({ name: "AgendarPage" });

const route = useRoute();
const router = useRouter();

const token = computed(() => (route.params as { token?: string }).token ?? "");

const loading = ref(true);
const fatal = ref(false);
const fatalMessage = ref("");
const context = ref<SchedulingContext | null>(null);

const clinicName = computed(
  () => context.value?.clinic.name ?? "Agendamento online"
);

const appointment = computed<SchedulingContextAppointment | null>(
  () => context.value?.appointment ?? null
);

onMounted(async () => {
  if (!token.value) {
    fatal.value = true;
    fatalMessage.value = "Este link é inválido ou não foi encontrado.";
    loading.value = false;
    return;
  }

  try {
    context.value = await publicScheduling.context(token.value);
  } catch (err) {
    fatal.value = true;
    fatalMessage.value =
      readApiMessage(err) ?? "Não foi possível carregar o agendamento.";
  } finally {
    loading.value = false;
  }
});

function readApiMessage(err: unknown): string | null {
  if (!err || typeof err !== "object") {
    return null;
  }

  const data = (err as { response?: { data?: Record<string, unknown> } })
    .response?.data;
  const code = data?.code as string | undefined;
  const status = (err as { response?: { status?: number } }).response?.status;
  const message = data?.message as string | undefined;

  if (code === "TOKEN_INVALID" || status === 404)
    return "Este link é inválido ou não foi encontrado.";
  if (code === "TOKEN_EXPIRED" || code === "TOKEN_USED" || status === 410)
    return "Este link expirou ou já foi utilizado.";
  return message ?? null;
}

function goHome() {
  void router.push("/auth");
}
</script>

<style scoped lang="scss">
.mk-schedule {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.mk-schedule__eyebrow {
  margin: 0;
}

.mk-schedule__loading {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mk-schedule__fatal {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 0;
  text-align: center;
  color: var(--mk-muted);
}
</style>
