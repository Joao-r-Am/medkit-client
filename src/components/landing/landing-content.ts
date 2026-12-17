/**
 * Textos da página de apresentação. `soon: true` marca o que ainda não existe
 * no sistema (selo "Em desenvolvimento"): financeiro, WhatsApp, prontuário,
 * CID e medicamentos não têm endpoint na API.
 */
export type LandingFeature = {
  icon: string;
  title: string;
  description: string;
  soon?: boolean;
};

export type LandingSection = {
  id: string;
  eyebrow: string;
  title: string;
  lead: string;
  tone: "ivory" | "sand" | "shell";
  features: LandingFeature[];
  /** Mostra o botão "Começar agora" ao lado do texto. */
  cta?: boolean;
};

export const LANDING_NAV = [
  { id: "pacientes", label: "Pacientes" },
  { id: "agendamentos", label: "Agendamentos" },
  { id: "financeiro", label: "Financeiro" },
  { id: "cadastros", label: "Cadastros" }
];

export const LANDING_PILLARS: LandingFeature[] = [
  {
    icon: "sym_o_domain",
    title: "Várias clínicas, uma conta",
    description: "Troque de clínica no topo da tela e leve seus dados junto."
  },
  {
    icon: "sym_o_badge",
    title: "Equipe com papéis",
    description:
      "Convide por e-mail como administrador, operador ou profissional."
  },
  {
    icon: "sym_o_link",
    title: "Paciente se agenda sozinho",
    description: "Um link com validade, sem o paciente precisar instalar nada."
  }
];

export const LANDING_SECTIONS: LandingSection[] = [
  {
    id: "pacientes",
    eyebrow: "Pacientes",
    title: "Tudo sobre quem você atende",
    lead: "Do cadastro ao histórico clínico, em um só lugar.",
    tone: "ivory",
    features: [
      {
        icon: "sym_o_person_check",
        title: "Cadastro de pacientes",
        description:
          "Organize todos os seus pacientes em um único lugar, com busca por nome ou CPF."
      },
      {
        icon: "sym_o_person_add",
        title: "Cadastro automatizado",
        description:
          "Preenchimento rápido e sem retrabalho para acelerar o atendimento.",
        soon: true
      },
      {
        icon: "sym_o_clinical_notes",
        title: "Fichamento de pacientes",
        description: "Prontuários e fichas completas, sempre ao seu alcance.",
        soon: true
      },
      {
        icon: "sym_o_history",
        title: "Histórico do paciente",
        description:
          "Todo o percurso clínico registrado e acessível em segundos.",
        soon: true
      }
    ]
  },
  {
    id: "agendamentos",
    eyebrow: "Agendamentos",
    title: "Agendamentos que saem do caderno da recepção",
    lead: "O paciente marca pelo link, a equipe confirma pela agenda e ninguém precisa de planilha paralela.",
    tone: "shell",
    cta: true,
    features: [
      {
        icon: "sym_o_link",
        title: "Link de autoagendamento",
        description:
          "O paciente escolhe um horário livre do profissional, dentro da validade do link."
      },
      {
        icon: "sym_o_task_alt",
        title: "Status em cada consulta",
        description:
          "Agendado, confirmado, concluído ou cancelado — a recepção vê tudo de relance."
      },
      {
        icon: "sym_o_chat",
        title: "WhatsApp integrado",
        description:
          "Confirmações e lembretes de consultas direto na conversa.",
        soon: true
      },
      {
        icon: "sym_o_notifications_active",
        title: "Mais retornos",
        description:
          "Lembretes inteligentes que trazem seus pacientes de volta.",
        soon: true
      }
    ]
  },
  {
    id: "financeiro",
    eyebrow: "Financeiro",
    title: "Faturamento sem complicação",
    lead: "Controle de cobranças, notas e recebimentos em poucos cliques.",
    tone: "ivory",
    features: [
      {
        icon: "sym_o_receipt_long",
        title: "Emissão de notas fiscais",
        description: "Integração para emissão de NF-e sem sair do sistema.",
        soon: true
      },
      {
        icon: "sym_o_monitoring",
        title: "Relatórios financeiros",
        description: "Visão clara do caixa da clínica com poucos cliques.",
        soon: true
      },
      {
        icon: "sym_o_payments",
        title: "Pix, cartão e boleto",
        description:
          "Diversos meios de pagamento — cartão, Pix, boleto e dinheiro.",
        soon: true
      },
      {
        icon: "sym_o_health_and_safety",
        title: "Cadastro de convênios",
        description:
          "Convênios e planos de saúde organizados para facilitar seu dia.",
        soon: true
      }
    ]
  },
  {
    id: "cadastros",
    eyebrow: "Cadastros gerais",
    title: "Base padronizada e sempre à mão",
    lead: "Códigos e tabelas que alimentam toda a operação da clínica — TUSS, CID e medicamentos no mesmo padrão para todo mundo da equipe.",
    tone: "sand",
    features: [
      {
        icon: "sym_o_lab_profile",
        title: "Procedimentos e exames",
        description:
          "Procedimentos organizados por valores e duração, com os exames da tabela TUSS."
      },
      {
        icon: "sym_o_vital_signs",
        title: "Cadastro de CID",
        description: "Classificações de doenças sempre atualizadas e prontas.",
        soon: true
      },
      {
        icon: "sym_o_medication",
        title: "Medicamentos",
        description: "Tabela de medicamentos completa para a prescrição.",
        soon: true
      }
    ]
  },
  {
    id: "agenda",
    eyebrow: "Agenda",
    title: "Uma agenda que se adapta à sua rotina",
    lead: "Visualize o dia de cada profissional do jeito que fizer sentido para você.",
    tone: "ivory",
    features: [
      {
        icon: "sym_o_calendar_view_week",
        title: "Tabela, calendário e semana",
        description:
          "Navegue por tabela, calendário e modo agenda como preferir — a mesma informação, três leituras."
      },
      {
        icon: "sym_o_stethoscope",
        title: "Agendas por profissional",
        description:
          "Filtre a agenda por profissional e veja só os atendimentos de cada um."
      }
    ]
  }
];

/** Agenda ilustrativa do hero (dados fixos, não vêm da API). */
export const LANDING_SAMPLE_DAY = {
  date: "Segunda, 14 de dezembro",
  items: [
    {
      time: "10:00 – 10:50",
      patient: "Gustavo Henrique Barros",
      detail: "Dr. André Luiz Pacheco · Ortopedia",
      status: "CONFIRMED"
    },
    {
      time: "12:10 – 13:05",
      patient: "Larissa Cardoso Pinto",
      detail: "Dr. Gustavo Meirelles · Endocrinologia",
      status: "SCHEDULED"
    },
    {
      time: "15:20 – 16:20",
      patient: "João Pedro Almeida",
      detail: "Dra. Patrícia Machado · Consulta de retorno",
      status: "COMPLETED"
    }
  ]
};
