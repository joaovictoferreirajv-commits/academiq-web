# INTEGRAÇÃO SIGAA — Implementação Completa no AcademiQ

## CONTEXTO

Validamos que o web scraping do SIGAA do CEFET-MG funciona. Conseguimos extrair com sucesso:
- Dados do aluno (matrícula, curso, email)
- 6 de 7 disciplinas com nome, sala, horário e período
- Notícias dos professores (tarefas, sites, vídeos, tópicos de aula)
- Atividades pendentes com prazo

O SIGAA (Sistema Integrado de Gestão de Atividades Acadêmicas) é o sistema acadêmico usado em ~50+ universidades federais e institutos federais do Brasil. Ele NÃO possui API pública — toda integração é feita via web scraping (HTTP requests simulando um navegador).

A URL do SIGAA do CEFET-MG é: `https://sig.cefetmg.br/sigaa`
Login usa CPF (campo `user.login`) e senha (campo `user.senha`).

---

## PROBLEMAS CONHECIDOS PARA RESOLVER

### 1. Disciplinas com dois horários
Programação Web tem horário `4M34 5T34` (Quarta manhã E Quinta tarde). O regex anterior só capturava o primeiro. O parser precisa capturar TODOS os códigos de horário na mesma célula, que podem estar separados por espaço.

### 2. Disciplina faltando (Psicologia)
PSICOLOGIA APLICADA ÀS ORGANIZAÇÕES (sala 301, horário 2N34) não foi capturada. Provavelmente o HTML dela tem um formato ligeiramente diferente (talvez o `frontEndIdTurma` ou a estrutura do `<td>` varia). O parser precisa ser mais flexível.

### 3. Frequência não foi extraída
O portal principal não mostra frequência diretamente — ela está dentro da turma virtual de cada disciplina. Para acessar, é necessário entrar em cada turma virtual individualmente e navegar até a seção de frequência. Isso requer requests adicionais após o login.

### 4. Notas por disciplina
Similar à frequência — as notas detalhadas estão dentro de cada turma virtual, não no portal principal.

### 5. Notícias que requerem confirmação
De vez em quando o SIGAA exibe uma notícia que o aluno precisa confirmar leitura. Isso pode bloquear o scraping. O sistema precisa detectar essa situação e avisar o usuário.

---

## PROJETOS DE REFERÊNCIA NO GITHUB

Analise estes projetos existentes e extraia ideias, padrões e soluções que possam melhorar nossa implementação:

### sigaa-api (GeovaneSchmitz) — NPM: sigaa-api
- Repo: github.com/GeovaneSchmitz/sigaa-api (arquivado abril/2024, MIT license)
- TypeScript/Node.js — mesma stack do AcademiQ
- A mais completa: suporta login, turmas, notas, notícias, atividades, download de arquivos, foto de perfil, email
- Testada em IFSC, IFFar, UFPB
- O mesmo autor criou um bot Telegram (sigaa-telegram-integration) que envia notícias e agendas
- Fork ativo: Alfred-lms/Api-Sigaa

### SIGAAGrades (acristoffers) — ESPECÍFICO PARA CEFET-MG
- Repo: github.com/acristoffers/SIGAAGrades
- Flutter/Kotlin para mobile
- Foco em agregar notas do SIGAA do CEFET-MG
- Menciona o problema das "notícias que requerem confirmação"
- Confirma que o scraping funciona no CEFET

### sigaa-next-client (dduartee) — Interface Next.js
- Repo: github.com/dduartee/sigaa-next-client
- Frontend Next.js que usa sigaa-api como backend
- Mostrava todas as notas em uma única página, horários, tarefas
- Armazenava dados temporariamente para performance
- FOI BLOQUEADO por reCAPTCHA no IFSC em março/2023

### sigaa-tasks (andrfranklin) — Extrator de tarefas UFRN
### Projetos UnB — Automação de horários para Google Calendar

Com base nesses projetos, sugira implementações e inovações que eles NÃO fizeram ou fizeram parcialmente, e que o AcademiQ pode fazer melhor por ser um projeto mais moderno e completo.

---

## O QUE IMPLEMENTAR

### PARTE 1 — Backend: Módulo SIGAA Scraper

Criar `backend/src/services/sigaaService.ts` com a lógica de scraping.

NÃO usar a lib sigaa-api do npm (está arquivada e foi feita para IFSC, não funciona no CEFET). Implementar scraper próprio baseado no que já validamos:

**Fluxo de login:**
1. GET `/sigaa/verTelaLogin.do` → extrair action URL com jsessionid
2. POST para a action URL com body: `user.login=CPF&user.senha=SENHA&width=1920&height=1080&urlRedirect=&subsistemaRedirect=&acao=&acessibilidade=`
3. Seguir cadeia de redirects: `paginaInicial.do → telasPosSelecaoVinculos.jsf → verPortalDiscente.do → portais/discente/discente.jsf`
4. Resultado: HTML do portal do discente (~66KB)

**IMPORTANTE:** Usar `process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'` para o CEFET (certificado SSL não verificável).

**Extração de disciplinas do portal:**
O HTML do portal contém uma tabela de turmas com este padrão EXATO por disciplina:

```html
<td class="descricao">
  <form id="form_acessarTurmaVirtualj_id_N" ...>
    <a href="#" onclick="...frontEndIdTurma':'HASH_DA_TURMA'...">NOME DA DISCIPLINA</a>
  </form>
</td>
<td class="info" style="text-align:left">SALA</td>
<td class="info"><center>HORARIO_CODE (DATA_INICIO - DATA_FIM)</center></td>
```

Onde HORARIO_CODE pode ter MÚLTIPLOS códigos separados por espaço (ex: `4M34 5T34`).

Cada código de horário segue o formato: `DIA + TURNO + AULAS`
- Dia: 2=Seg, 3=Ter, 4=Qua, 5=Qui, 6=Sex, 7=Sab
- Turno: M=Manhã, T=Tarde, N=Noite
- Aulas: números dos tempos (ex: 12 = primeiro e segundo tempo)

Horários do CEFET-MG (extraídos do atestado de matrícula):
```
M1=07:00-07:50, M2=07:50-08:40, M3=08:55-09:45, M4=09:45-10:35, M5=10:50-11:40, M6=11:40-12:30
T1=13:50-14:40, T2=14:40-15:30, T3=15:50-16:40, T4=16:40-17:30
N1=19:00-19:50, N2=19:50-20:40, N3=20:55-21:45, N4=21:45-22:35
```

**Extração de notícias/atualizações:**
Na seção "Últimas Atualizações" do portal, cada atualização segue:
```html
<td>
  DATA - <a ...>NOME_DISCIPLINA (SEMESTRE)</a>
</td>
<td>DESCRICAO (Nova tarefa:, Nova Notícia:, Indicação de Site:, etc)</td>
```

**Extração de atividades pendentes:**
Na seção "Minhas atividades", cada tarefa com prazo aparece com data/hora e nome da disciplina.

**Extração de frequência (NOVO — precisa navegar para turma virtual):**
Para cada disciplina, fazer POST para acessar a turma virtual usando o `frontEndIdTurma`, depois navegar para a seção de frequência. Analisar o HTML retornado para extrair datas e status (presente/falta/justificada).

**Extração de notas (NOVO — precisa navegar para turma virtual):**
Similar à frequência — entrar na turma virtual e buscar a seção de notas com valores e pesos.

### PARTE 2 — Backend: Rotas SIGAA

Criar `backend/src/controllers/sigaaController.ts` e `backend/src/routes/sigaa.ts`:

```
POST /api/sigaa/connect
  Body: { sigaaUrl, cpf, senha }
  Retorna: { aluno, disciplinas[], atualizacoes[], atividades[] }
  NÃO armazena cpf/senha no banco
  
POST /api/sigaa/import
  Body: { disciplinas: [...selecionadas], importNotas: bool, importFrequencia: bool }
  Mapeia dados do SIGAA para as tabelas do AcademiQ:
    - disciplinas → subjects (nome, código, sala, professor)
    - horários → schedules (dia_semana, hora_inicio, hora_fim)
    - notas → grades (se disponível)
    - frequência → attendances (se disponível)
    - atividades/tarefas → assessments (título, prazo, tipo)
    - notícias → assessments ou notes (dependendo do tipo)
  Se a matéria já existe (mesmo código), ATUALIZA em vez de duplicar

POST /api/sigaa/sync
  Body: { sigaaUrl, cpf, senha }
  Atualiza dados que mudaram desde a última importação (novas notas, faltas, tarefas)
```

### PARTE 3 — Frontend: Página/Modal de Importação SIGAA

Na SettingsPage (ou como modal acessível do dashboard), criar seção "Importar do SIGAA":

**Tela 1 — Conexão:**
- Input: URL do SIGAA (pré-preenchido com `https://sig.cefetmg.br/sigaa` se detectar CEFET)
- Input: CPF (formatado com máscara)
- Input: Senha (type=password)
- Aviso glass-card: "🔒 Suas credenciais não são armazenadas. São usadas apenas durante a importação e descartadas imediatamente após."
- Botão "Conectar ao SIGAA" com loading animado
- Progresso: "Conectando... → Autenticando... → Buscando disciplinas..."

**Tela 2 — Preview (após conexão bem-sucedida):**
- Card do aluno: nome, matrícula, curso (dados vindos do SIGAA)
- Lista de disciplinas encontradas, cada uma com:
  - Checkbox (marcado por padrão)
  - Nome da disciplina
  - Sala e horário formatado
  - Professor (se disponível)
  - Badge "Já importada" se já existir no AcademiQ
- Seção de notícias/tarefas recentes
- Toggle: "Importar notas" / "Importar frequência" (se disponível)
- Botão "Importar Selecionadas"

**Tela 3 — Resultado:**
- Resumo: "7 disciplinas importadas, 3 atividades adicionadas"
- Toast de sucesso
- Botão "Ver no Dashboard"

**Tratamento de erros:**
- CPF/senha incorretos → "Credenciais inválidas. Verifique seu CPF e senha."
- Notícia pendente bloqueando → "Existe uma notícia pendente no SIGAA que precisa ser confirmada. Acesse sig.cefetmg.br/sigaa no navegador, confirme a notícia, e tente novamente."
- Timeout → "O SIGAA está demorando para responder. Tente novamente em alguns minutos."
- SSL error → tratar internamente (não mostrar ao usuário)
- Disciplina não parseada → log no console mas não bloquear a importação

### PARTE 4 — Adaptações no AcademiQ para receber a integração

Sugira e implemente mudanças necessárias nas tabelas, componentes e páginas existentes para que a integração SIGAA se encaixe naturalmente no app. Exemplos do que pode precisar mudar:

- Tabela `subjects`: precisa de campo `sigaa_code` e `sigaa_turma_id` para evitar duplicatas na re-importação?
- Tabela `schedules`: precisa de campo `sigaa_horario_raw` para manter o código original?
- Tabela `assessments`: precisa de campo `source` para diferenciar tarefas manuais vs importadas do SIGAA?
- Dashboard: precisa de um card/banner "Importar do SIGAA" para quem ainda não importou?
- Sidebar: precisa de ícone/botão de sync rápido?
- Algum componente existente precisa ser adaptado?

Avalie o banco de dados atual, os componentes e páginas existentes, e sugira TODAS as mudanças que julgar necessárias antes de implementar. Me mostre um plano das mudanças antes de executá-las.

### PARTE 5 — Inovações além dos projetos existentes

Os projetos do GitHub são antigos (2021-2024) e limitados. O AcademiQ pode fazer muito mais. Sugira e implemente inovações como:

- Sincronização inteligente (detectar o que mudou desde a última sync)
- Notificações quando uma nova nota ou tarefa for detectada no SIGAA
- Importação de arquivos/materiais das turmas virtuais
- Detecção automática da instituição pela URL do SIGAA
- Cache de sessão para não precisar re-logar a cada sync
- Suporte a múltiplas instituições (não só CEFET — o formato do SIGAA é padrão UFRN)
- Qualquer outra ideia que melhore a experiência do estudante

---

## REGRAS DE SEGURANÇA

1. NUNCA armazenar CPF ou senha do SIGAA no banco de dados
2. As credenciais são usadas apenas durante a requisição e descartadas
3. Toda comunicação com o SIGAA é server-side (nunca no browser)
4. Usar HTTPS para todas as requisições
5. O `NODE_TLS_REJECT_UNAUTHORIZED = '0'` deve ser aplicado APENAS para requests ao SIGAA, não globalmente
6. Tokens de sessão do SIGAA (cookies) são temporários e descartados após a extração

---

## INSTRUÇÕES FINAIS

1. PRIMEIRO: analise o banco de dados atual, componentes e páginas. Me mostre um plano de TODAS as mudanças necessárias.
2. DEPOIS: implemente o plano aprovado.
3. Use o padrão de envelope `{ success: true, data: {...} }` em todas as rotas.
4. Mantenha o visual glassmorphism premium em todos os componentes novos.
5. Animações Framer Motion em todas as transições.
6. Responsivo em mobile.
