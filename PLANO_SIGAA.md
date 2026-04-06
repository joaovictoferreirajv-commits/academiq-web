# PLANO DE IMPLEMENTAÇÃO — Integração SIGAA no AcademiQ

> Documento gerado após entrevista detalhada com o desenvolvedor.
> Este plano é a fonte de verdade para toda a implementação.
> **Contexto**: Projeto de extensão do CEFET-MG. Foco exclusivo no SIGAA do CEFET-MG.

---

## PROGRESSO GERAL

| Fase | Status | Detalhes |
|------|--------|----------|
| 1.1 — Migration DB | ✅ Concluído | Tabelas e campos criados, migration executada |
| 1.2 — Módulo Scraper | ✅ Concluído | 9 arquivos + 6 scripts de teste, validado contra HTML real |
| 1.3 — Controller + Rotas | ✅ Concluído | sigaaController.ts com 6 endpoints, testado com dados reais |
| 1.4 — Frontend SigaaPage | ✅ Concluído | SigaaPage.tsx + sigaaStore.ts, fluxo multi-etapa completo |
| 1.5 — Sidebar + Rotas | ✅ Concluído | Item SIGAA na sidebar, rota /sigaa registrada |
| Bugs pós-implementação | ✅ Corrigidos | Deduplicação, sync manual, dashboard, frequência (ver abaixo) |
| Fase 2 — Auto-Sync | ⬜ Pendente | |
| Fase 3 — Analytics | ⬜ Pendente | |

---

## DECISÕES CONFIRMADAS

| Decisão | Escolha |
|---------|---------|
| Papel do SIGAA | Fonte principal de dados + cadastro manual como complemento |
| Escopo institucional | Só CEFET-MG (sem abstração multi-instituição) |
| Arquitetura do scraper | Inspirado na sigaa-api (modular: sessão, parsing, cache) |
| Credenciais — sync manual | Cache criptografado no localStorage (chave derivada da senha AcademiQ) |
| Credenciais — auto-sync | Opt-in: armazenadas criptografadas no banco (AES-256) com revogação fácil |
| Notícias pendentes SIGAA | Oferecer escolha: auto-confirmar via scraping OU resolver manualmente |
| Extração de notas/frequência | Progressivo com feedback (portal primeiro → turmas virtuais em background) |
| Dashboard | Manter layout atual, popular com dados SIGAA |
| Análise preditiva | Redesign total da ReportsPage com cálculos matemáticos |
| UI da integração | Página própria /sigaa como hub de integração |
| Arquivos/materiais | V1: só links para materiais do SIGAA (sem download real) |
| Faseamento | 3 fases incrementais |
| Frequência mínima CEFET-MG | 75% da carga horária (1 aula = 60 min) |
| Pesos nas provas | NÃO existe peso no CEFET-MG — cada avaliação tem nota máxima própria |

---

## FASE 1 — Scraper + Importação Básica

> Objetivo: Conectar ao SIGAA, extrair dados e importar para o AcademiQ.

### 1.1 — Alterações no Banco de Dados (Migration) ✅

Migration executada com sucesso. Tabelas criadas:
- `sigaa_connections` — conexão SIGAA por usuário (credenciais criptografadas, status de sync)
- `sigaa_sync_history` — histórico de sincronizações
- `sigaa_materials` — links de materiais do SIGAA

Campos adicionados em tabelas existentes:
- `subjects`: `sigaa_code`, `sigaa_turma_id`, `sigaa_horario_raw`, `source`, `sigaa_total_aulas`, `sigaa_presencas`, `sigaa_freq_pct`
- `assessments`: `source`, `sigaa_id`
- `attendance`: `source`
- `grades`: `source`

> **Nota:** `sigaa_total_aulas`, `sigaa_presencas` e `sigaa_freq_pct` foram adicionados em correção posterior
> para guardar o resumo oficial de frequência do SIGAA (ver seção Bugs Corrigidos).

### 1.2 — Backend: Módulo SIGAA Scraper ✅

Módulo completo criado e **validado contra HTML real do CEFET-MG**:

```
backend/src/services/sigaa/
├── index.ts                  # Export principal
├── sigaaSession.ts           # Login, cookies, redirect chain, sessão HTTP
├── sigaaParser.ts            # Parsing de HTML do portal (disciplinas, news, atividades)
├── sigaaPortal.ts            # Orquestração: login → news → extração completa
├── sigaaTurmaVirtual.ts      # Navegação em turmas virtuais (notas, frequência, materiais)
├── sigaaScheduleParser.ts    # Parser de códigos de horário CEFET-MG (4M34 5T34 → objetos)
├── sigaaNewsHandler.ts       # Detecção e auto-confirmação de notícias pendentes
├── sigaaCrypto.ts            # Criptografia AES-256-GCM de credenciais
├── types.ts                  # Tipos TypeScript do módulo
│
├── test-connection.ts        # Teste: login + extração do portal
├── test-dump-html.ts         # Teste: salva HTML do portal para análise
├── test-dump-turma.ts        # Teste: salva HTML da turma virtual
├── test-dump-sections.ts     # Teste: salva HTMLs de notas e frequência
├── test-dump-multi.ts        # Teste: dump de múltiplas matérias (quimica, progweb, ingles)
├── test-turma-virtual.ts     # Teste: extração ao vivo de notas/freq com filtros
├── test-parse-dumps.ts       # Teste: validação offline dos parsers contra dumps salvos
├── test-dump-notas-freq.ts   # Diagnóstico: dump de notas + frequência com análise estrutural
│
├── portal-dump.html          # Dump real do portal (7 matérias)
├── turma-dump.html           # Dump real da turma virtual (Empreendedorismo)
├── notas-quimica.html        # Dump de notas — Química Básica (2 avaliações)
├── notas-progweb.html        # Dump de notas — Programação Web (1 avaliação)
├── notas-ingles.html         # Dump de notas — Inglês (sem notas lançadas)
├── notas-dump.html           # Dump de notas — Empreendedorismo (sem notas)
├── notas-dump-0.html         # Dump diagnóstico de notas (discIndex=0)
├── frequencia-quimica.html   # Dump de frequência — Química (90%)
├── frequencia-progweb.html   # Dump de frequência — Prog Web (90%)
├── frequencia-ingles.html    # Dump de frequência — Inglês (70% ⚠️ abaixo mínimo)
├── frequencia-dump.html      # Dump de frequência — Empreendedorismo (90%)
└── frequencia-dump-0.html    # Dump diagnóstico de frequência (discIndex=0)
```

#### O que foi descoberto e ajustado durante a implementação:

**Navegação no SIGAA** — Toda navegação usa `jsfcljs` (form POST via JavaScript), não links `href`.
Tanto a entrada nas turmas virtuais quanto os menus internos ("Ver Notas", "Frequência") funcionam
via submissão de formulário com parâmetros extraídos do `onclick`:
```
jsfcljs(document.getElementById('formMenu'),
  {'formMenu:j_id_jsp_311393315_97':'formMenu:j_id_jsp_311393315_97'}, '')
```
Isso exigiu a criação de `navigateToSection()` genérica no `sigaaTurmaVirtual.ts`.

**Estrutura real da tabela de notas** — Completamente diferente do esperado:
- Tabela `table.tabelaRelatorio` (não `table.listing`)
- Metadados das avaliações em `<input type="hidden">` dentro do header `tr#trAval`:
  - `denAval_[ID]` = nome completo (ex: "Método científico (evidências e hipóteses)")
  - `notaAval_[ID]` = nota máxima da avaliação (ex: "5.0", "6.0", "3.0")
  - `abrevAval_[ID]` = abreviação (ex: "AV1", "TH")
- NÃO existe peso nas avaliações do CEFET-MG
- Notas usam vírgula como separador decimal (5,0)
- Cada avaliação tem nota máxima própria (não é sempre 100)

**Estrutura real da tabela de frequência** — Também diferente, e com limitação importante:
- Tabela `table.listing` com apenas 2 colunas: "Data" + "Situação"
- Formatos de status:
  - `"Presente"` → presente
  - `"N Falta(s)"` → ausente com contagem (ex: "2 Falta(s)")
  - `<span style="color: red;">Não Registrada</span>` → aula não registrada pelo professor
- Seção de resumo em `div.botoes-show`:
  - "Presenças Registradas: 27"
  - "Número de Aulas definidas pela CH do Componente: 30"
  - "Porcentagem de Frequência em relação a CH: 90%"
- ⚠️ **LIMITAÇÃO CONFIRMADA**: A `table.listing` renderiza apenas ~4 linhas (sessões recentes).
  Registros anteriores (incluindo faltas do início do semestre) **não estão no HTML**.
  O `div.botoes-show` sempre contém os totais completos do semestre.
  Solução: usar os valores do resumo como fonte de verdade para cálculo de percentual.

**Sessão entre navegações** — Após navegar para uma seção (ex: "Ver Notas"), a sessão muda
e não é possível navegar para outra seção (ex: "Frequência") sem re-entrar na turma virtual.
O scraper trata isso re-entrando na turma entre cada extração.

#### Resultados da validação com dados reais:

```
── Química Básica ──
  NOTAS: 2 avaliação(ões)
    → [AV1] Método científico (evidências e hipóteses): 5/5
    → [AV2] Avaliação Cálculos Químicos (Mol, Constante de Avogadro): 0/6
  RESUMO FREQ: 27 presenças / 30 aulas = 90%

── Programação Web ──
  NOTAS: 1 avaliação(ões)
    → [TH] Tabela HTML: 3/3
  RESUMO FREQ: 54 presenças / 60 aulas = 90%

── Inglês Instrumental II ──
  NOTAS: Ainda não foram lançadas notas
  FREQ: 3 faltas (2 cada) = 6 faltas totais
  RESUMO FREQ: 21 presenças / 30 aulas = 70% ⚠️ ABAIXO DO MÍNIMO (75%)
```

#### Tipos TypeScript do módulo:

```typescript
interface SigaaNota {
  titulo: string        // "Método científico (evidências e hipóteses)"
  abreviacao: string    // "AV1"
  valor: number | null  // nota obtida (null se não lançada)
  maxValor: number      // nota máxima da avaliação (5.0, 6.0, etc)
}

interface SigaaFrequencia {
  data: string          // "2026-03-15" (ISO)
  status: 'present' | 'absent' | 'justified' | 'unregistered'
  faltas: number        // 0 se presente, N se "N Falta(s)"
}

interface SigaaFrequenciaResumo {
  presencas: number     // total de presenças
  totalAulas: number    // aulas definidas pela CH
  percentual: number    // % de frequência
}
```

### 1.3 — Backend: Controller e Rotas SIGAA ✅

Implementado em `backend/src/controllers/sigaaController.ts` com 6 endpoints:

| Endpoint | Método | Status |
|----------|--------|--------|
| `/api/sigaa/connect` | POST | ✅ Login + extração do portal |
| `/api/sigaa/import` | POST | ✅ Importação com seleção de disciplinas |
| `/api/sigaa/sync` | POST | ✅ Sync com credenciais salvas ou manuais |
| `/api/sigaa/status` | GET | ✅ Status da conexão do usuário |
| `/api/sigaa/history` | GET | ✅ Histórico de sincronizações |
| `/api/sigaa/disconnect` | DELETE | ✅ Remove credenciais, mantém dados |

Rotas registradas em `backend/src/routes/index.ts`.

**Estratégias de importação implementadas:**
- Subjects: upsert por `sigaa_turma_id` (dedup correto para CEFET-MG onde `sigaa_code` costuma ser vazio)
- Grades: delete-then-insert por subject (re-import limpo)
- Attendance: delete-then-insert por subject (re-import limpo) + ON CONFLICT para duplicatas de data
- Materials: ON CONFLICT DO NOTHING (acumulativo)
- Activities (Minhas Atividades): delete-then-insert com fuzzy-match para subject via nome

### 1.4 — Frontend: Página /sigaa (Hub de Integração) ✅

Implementado em `frontend/src/pages/SigaaPage.tsx` + `frontend/src/store/sigaaStore.ts`.

**Fluxo multi-etapa implementado:**
- **Estado desconectado**: card explicativo + botão "Conectar ao SIGAA"
- **Etapa 1 — Conexão**: inputs CPF/senha com toggle de visibilidade, checkbox auto-confirmar notícias, progresso animado
- **Etapa 2 — Preview**: card do aluno, lista de disciplinas com checkboxes, toggles de importação, opt-in credenciais
- **Etapa 3 — Importação**: barra de progresso, resumo ao finalizar, toast de sucesso
- **Estado conectado**: info do aluno, última sincronização, botão "Sincronizar agora", form de credenciais manuais colapsável para sync pontual, histórico, botão desconectar

### 1.5 — Adaptações na Sidebar e Rotas ✅

- Item "SIGAA" adicionado na sidebar com ícone
- Rota `/sigaa` registrada no React Router

### 1.6 — Dependências

**Backend:**
- ✅ `cheerio` — instalado (parsing de HTML)
- HTTP nativo do Node.js (sem axios no backend, usa https/http com cookie jar customizado)

**Frontend:**
- Nenhuma nova (usar componentes UI existentes + Framer Motion)

---

## BUGS CORRIGIDOS PÓS-IMPLEMENTAÇÃO

### Bug 1 — Deduplicação de matérias duplicadas ✅
**Problema:** `sigaa_code` é vazio no CEFET-MG para muitas disciplinas, causando duplicatas.
**Solução:** Chave de deduplicação trocada para `sigaa_turma_id` (único por turma).

### Bug 2 — Sync com credenciais manuais ✅
**Problema:** Botão de sync não aceitava credenciais digitadas manualmente (sem salvar no banco).
**Solução:** `sigaaStore.syncSigaa()` aceita `{ cpf?, senha? }` opcionais; SigaaPage exibe form colapsável.

### Bug 3 — Dashboard "Próximas Tarefas" vazio ✅
**Problema:** Atividades do portal SIGAA ("Minhas Atividades") não eram importadas como assessments.
**Solução:** `importSigaa` e `syncSigaa` agora importam `data.atividades` para a tabela `assessments`
com fuzzy-match por nome de disciplina, parsing de prazo e mapeamento de tipo.

### Bug 4 — Frequência sempre mostrando 100% ✅
**Problema:** O `table.listing` no HTML de frequência renderiza apenas ~4 sessões recentes.
Faltas de semanas anteriores não aparecem → `absences_count = 0` → fórmula retorna 100%.

**Solução:** Armazenar o resumo oficial do SIGAA (`div.botoes-show`) diretamente na tabela `subjects`:
- Novos campos: `sigaa_total_aulas`, `sigaa_presencas`, `sigaa_freq_pct`
- `sigaaController` salva esses valores após importar frequência
- `subjectsController.enrichRow` e `dashboardController` usam esses campos quando disponíveis,
  em vez da fórmula `workload_hours / hours_per_class` baseada em registros parciais

**Limitação remanescente:** O contador global "total de faltas" no dashboard ainda contabiliza
apenas os registros individuais da tabela `attendance` (sessões recentes importadas), não o
somatório dos resumos SIGAA. Impacto cosmético menor — o percentual por matéria está correto.

---

## FASE 2 — Auto-Sync + Notificações + Hub Completo ⬜

> Objetivo: Sincronização automática periódica com detecção de mudanças e notificações.

### 2.1 — Backend: Job de Auto-Sync
- Criar `backend/src/jobs/sigaaAutoSync.ts`
- Usar `node-cron` para agendar syncs (default: 2x por dia — 8h e 18h)
- Para cada usuário com `auto_sync_enabled = true`: descriptografar → login → extrair → comparar → notificar

### 2.2 — Notificações Inteligentes
- Web Push API para notificações
- Tipos: nova nota, nova tarefa, nova falta, alerta de limite de faltas

### 2.3 — Frontend: Hub Completo
- Configuração de auto-sync, log detalhado, filtros, gerenciamento de notificações

---

## FASE 3 — Análise Preditiva + Redesign ReportsPage ⬜

> Objetivo: Transformar a ReportsPage em uma ferramenta preditiva poderosa.

### 3.1 — Cálculos Preditivos

**Nota necessária na próxima avaliação:**
- Baseado nas notas máximas de cada avaliação (sem pesos — CEFET-MG não usa pesos)
- Exemplo: AV1=5/5, AV2=0/6, AV3 max=10 → nota necessária para atingir meta

**Risco de reprovação por faltas (regra CEFET-MG):**
```
total_aulas = carga_horaria / 1  (1 aula = 60 min)
max_faltas = floor(total_aulas * 0.25)  // 75% frequência mínima
faltas_restantes = max_faltas - faltas_atuais
risco = 'baixo' se <50%, 'medio' se <75%, 'alto' se <90%, 'critico' se >=90%
```

**Projeção de média final:**
- Regressão linear simples nas notas existentes

**Indicador de saúde acadêmica:**
- Score 0-100 combinando: risco notas (40%), risco faltas (30%), entregas (30%)

### 3.2 — Frontend: ReportsPage Redesign Total

Nova estrutura com cards de saúde acadêmica, matérias em risco, progresso do semestre,
análise expandível por matéria, gráficos de evolução. Tudo com glassmorphism + Framer Motion.

---

## INOVAÇÕES vs PROJETOS EXISTENTES

| Feature | sigaa-api | SIGAAGrades | sigaa-next | AcademiQ |
|---------|-----------|-------------|------------|----------|
| Login CEFET-MG | ❌ | ✅ | ❌ (IFSC) | ✅ |
| Notas | ✅ | ✅ | ✅ | ✅ |
| Frequência | ✅ | ❌ | ✅ | ✅ |
| Horários | ✅ | ❌ | ✅ | ✅ |
| Materiais (links) | ✅ | ❌ | ✅ | ✅ |
| Auto-sync | ❌ | ❌ | ❌ | ✅ |
| Push notifications | ❌ | ❌ | ❌ | ✅ |
| Analytics preditivo | ❌ | ❌ | ❌ | ✅ |
| Nota necessária na prova | ❌ | ❌ | ❌ | ✅ |
| Risco de reprovação | ❌ | ❌ | ❌ | ✅ |
| Saúde acadêmica score | ❌ | ❌ | ❌ | ✅ |
| Auto-confirmar notícias | ❌ | ❌ | ❌ | ✅ |
| Hub de integração | ❌ | ❌ | ❌ | ✅ |
| UX glassmorphism premium | ❌ | ❌ | ❌ | ✅ |
| Cadastro manual + SIGAA | ❌ | ❌ | ❌ | ✅ |
| Dados persistem local | ❌ | ✅ (device) | ❌ (temp) | ✅ (banco) |

---

*Documento criado em 30/03/2026. Última atualização: 01/04/2026 (Fase 1 completa + bugs corrigidos).*
