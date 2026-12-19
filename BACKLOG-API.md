# Backlog da API (levantado no redesign do front)

O redesign foi feito só no front. O que o design pedia e a API não oferece aparece desabilitado com o selo "Em breve" (`SoonFeature`/`SoonBadge`) ou ficou de fora da tela. Esta lista junta esses pontos para a API.

Para achar no front tudo o que está esperando endpoint: `grep -rn "SoonFeature\|SoonBadge" src`.

## Clínica e configurações

| O que falta                                                                                       | Onde aparece no front                                                                 |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Editar os dados da clínica (`PUT /clinics/:id`)                                                   | Configurações › Dados da clínica: "Salvar alterações"                                 |
| Enviar e trocar o logo da clínica                                                                 | Configurações › Dados da clínica: "Enviar logo"                                       |
| Horários de atendimento da clínica                                                                | Configurações › Horários de atendimento                                               |
| Regras do agendamento online (antecedência, limite por dia etc.)                                  | Configurações › Agendamento online: "Editar regras"                                   |
| Notificações e WhatsApp: lembretes, confirmação, aviso ao paciente                                | Configurações › Notificações; modal de agendamento: "Avisar o paciente pelo WhatsApp" |
| Financeiro                                                                                        | Configurações › Financeiro; landing (seção "Em desenvolvimento")                      |
| Privacidade e LGPD (exportar/apagar dados do paciente, termos)                                    | Configurações › Privacidade e LGPD                                                    |
| Chave de API da clínica (a antiga tela `/credentials` chamava `/users/me/apikey`, que não existe) | Removida no redesign                                                                  |

## Conta do usuário

| O que falta                                              | Onde aparece no front                     |
| -------------------------------------------------------- | ----------------------------------------- |
| Editar o próprio perfil (`PUT /users/me` ou equivalente) | Perfil: "Editar perfil"                   |
| Alterar senha                                            | Perfil › Segurança                        |
| Listar e encerrar sessões                                | Perfil › Segurança                        |
| Preferências (notificações, tema etc.)                   | Perfil › Preferências                     |
| Esqueci minha senha                                      | Login, passo da senha                     |
| Entrar com link por e-mail                               | Login, passo de identificação             |
| Informar tentativas restantes / bloqueio por tentativas  | Fora da tela (o design mostra o contador) |

## Equipe

| O que falta                                                                                      | Onde aparece no front                                        |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Trocar o papel de um membro                                                                      | Equipe, menu da linha: "Trocar papel"                        |
| Suspender e remover membro da clínica                                                            | Equipe, menu da linha: "Remover da clínica"                  |
| Data de entrada do membro (`GET /clinics/:id/members`)                                           | Equipe: a linha mostra a data só quando há convite aceito    |
| Data de revogação do convite                                                                     | Equipe: convites revogados aparecem sem data                 |
| Restringir o papel Profissional à própria agenda, se for desejado (hoje ele vê a agenda inteira) | Cartão "O que cada papel faz" descreve o comportamento atual |

## Agenda e agendamentos

| O que falta                                                                                                                                           | Onde aparece no front                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Horários livres de um profissional fora do link público (hoje o front deriva de `schedule-slots` + agendamentos)                                      | Modal de agendamento: grade de horários                                                |
| Filtros de `schedule-slots` por profissional e período                                                                                                | Modal de agendamento e coluna "Agenda" de profissionais (hoje carregam todos os slots) |
| Criar a agenda do profissional automaticamente no cadastro                                                                                            | Modal de profissional: "Criar agenda própria"                                          |
| Contagem de usos do link de convite de agendamento                                                                                                    | Modal de convite (o design mostra "· 1 uso")                                           |
| Endpoint de resumo para a Home/dashboard (`GET /dashboard/summary?from&to`: totais, status, por profissional, por serviço, ocupação, novos pacientes) | Home e dashboard agregam no front, paginando de 100 em 100                             |

## Cadastros

| O que falta                                                                                                      | Onde aparece no front                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Busca (`q`) com total nas listagens, não só em `/selects`                                                        | Pacientes, profissionais e procedimentos filtram no front depois de carregar tudo; exames buscam no `/selects` sem total |
| Teto de 100 por página (`MAX_LIMIT`): aceitar mais, ou o front segue usando `fetchAllPages` (para em 30 páginas) | Todas as listas                                                                                                          |
| Exportar CSV                                                                                                     | Pacientes, profissionais, procedimentos e exames: "Exportar"                                                             |
| "Última consulta" e filtro "Com agendamento" / "Sem retorno há 6 meses" para pacientes                           | Fora da tela de pacientes                                                                                                |
| Especialidade em procedimentos                                                                                   | Fora da tela de procedimentos                                                                                            |
| Marcar procedimento como "disponível no link de autoagendamento"                                                 | Modal de procedimento                                                                                                    |
