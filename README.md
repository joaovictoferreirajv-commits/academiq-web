<p align="center">
  <img src="frontend/public/favicon.svg" width="90" alt="AcademiQ Logo" />
</p>

<h1 align="center">AcademiQ Web</h1>

<p align="center">
  <strong>Plataforma web fullstack para gestão acadêmica pessoal</strong><br/>
  Acompanhe notas, faltas, horários, avaliações e muito mais — com integração ao portal SIGAA.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/TypeScript-5.3-3178C6?logo=typescript&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white&style=flat-square" />
  <img src="https://img.shields.io/badge/PWA-instalável-5A0FC8?logo=pwa&logoColor=white&style=flat-square" />
</p>

---

## Índice

- [Sobre o Projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Stack Tecnológica](#stack-tecnológica)
- [Arquitetura](#arquitetura)
- [Estrutura de Pastas](#estrutura-de-pastas)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e Configuração](#instalação-e-configuração)
  - [1. Clonar o repositório](#1-clonar-o-repositório)
  - [2. Configurar o banco de dados](#2-configurar-o-banco-de-dados)
  - [3. Configurar o backend](#3-configurar-o-backend)
  - [4. Configurar o frontend](#4-configurar-o-frontend)
  - [5. Rodar em desenvolvimento](#5-rodar-em-desenvolvimento)
- [Variáveis de Ambiente](#variáveis-de-ambiente)
- [Banco de Dados](#banco-de-dados)
- [Scripts Disponíveis](#scripts-disponíveis)
- [API — Referência Completa](#api--referência-completa)
- [Integração SIGAA](#integração-sigaa)
- [Design System](#design-system)
- [Deploy](#deploy)
- [Fluxo de Desenvolvimento](#fluxo-de-desenvolvimento)
- [Troubleshooting](#troubleshooting)

---

## Sobre o Projeto

O **AcademiQ Web** nasceu como uma evolução de um app Electron e foi reescrito do zero como uma aplicação web moderna. É uma plataforma pessoal para estudantes universitários organizarem toda a sua vida acadêmica em um único lugar, com visual inspirado em glassmorphism (Linear, Arc Browser, Apple Vision OS).

> **Para o grupo:** Este é um projeto fullstack monorepo. O diretório `backend/` contém a API REST em Node.js/Express e o diretório `frontend/` contém a SPA em React. Eles rodam como processos separados e se comunicam via HTTP.

---

## Funcionalidades

### Autenticação e Perfil
- Cadastro e login com e-mail e senha
- JWT com **access token** (7 dias) + **refresh token** (30 dias)
- "Manter conectado" — persiste em `localStorage`; caso contrário, usa `sessionStorage`
- Refresh automático e transparente quando o token expira
- Edição de perfil (nome, instituição, curso)
- **Avatar interativo** na tela de login — segue o cursor com interpolação suave (lerp)

### Dashboard — Bento Grid
- **Calendário mensal** com destaque em datas com eventos
- **Média geral** com indicador visual de progresso
- **Carrossel de faltas** por matéria com autoplay
- **Próximas tarefas** baseadas nas avaliações cadastradas
- **Gráfico de horas** por dia da semana (barras animadas)
- Layout assimétrico responsivo — em mobile, tudo empilha em coluna única

### Matérias
- CRUD completo com nome, código, professor, sala, cor personalizada
- Definição individual de **carga horária**, **horas por aula** e **mínimo de presença (%)**
- Cálculo automático do limite máximo de faltas por matéria
- Visualização em cards com status de frequência e média atual
- Organização por semestres

### Notas e Avaliações
- Registro de avaliações (prova, trabalho, seminário, projeto, outro)
- Campos: título, valor, peso, nota máxima, data de entrega, status
- **Média ponderada** calculada automaticamente — `Σ(nota × peso) / Σ(peso)`
- Histórico de notas com suporte a múltiplas avaliações por matéria
- Vinculação nota ↔ avaliação (assessment)

### Frequência
- Registro de presença/falta/justificativa por data
- **Alertas progressivos** automáticos:
  - 🟡 Amarelo — atingiu 50% do limite de faltas
  - 🟠 Laranja — atingiu 75% do limite
  - 🔴 Vermelho — atingiu 90% do limite
  - ⛔ Reprovado — ultrapassou o limite
- Cálculo individual por matéria com base na carga horária configurada
- Rastreamento de fonte (manual vs. importado do SIGAA)

### Horários
- Grade de aulas semanal por matéria (dia da semana + horário de início/fim)
- Integração com o calendário para exibir aulas do dia

### Calendário
- Visualização mensal completa
- Painel lateral com detalhes do dia selecionado
- Integração com avaliações agendadas e horários de aula

### Anotações
- Editor por matéria com busca full-text
- Sistema de **tags** para organização
- Fixar anotações importantes no topo
- Visualização de conteúdo completo por card

### Arquivos
- Upload de documentos por matéria (PDF, imagens, etc.)
- Listagem com nome, tipo e tamanho
- Download e exclusão

### Semestres
- Criação e gerenciamento de períodos acadêmicos
- Definição de semestre ativo (is_current)
- Matérias vinculadas a semestres

### PWA (Progressive Web App)
- Instalável como aplicativo no celular e desktop
- `manifest.json` com ícones 192px e 512px
- Service Worker para suporte offline básico
- Notificações push para lembretes de avaliações

### Integração SIGAA *(CEFET-MG)*
- Consulte a seção [Integração SIGAA](#integração-sigaa) abaixo para detalhes completos

---

## Stack Tecnológica

### Frontend

| Tecnologia | Versão | Papel |
|-----------|--------|-------|
| React | 18.2 | UI Framework |
| TypeScript | 5.3 | Tipagem estática |
| Vite | 5.0 | Build tool + dev server |
| Tailwind CSS | 3.4 | Utilitários CSS |
| Framer Motion | 10 | Animações e transições |
| Zustand | 4.4 | Gerenciamento de estado global |
| React Router | 6.21 | Roteamento SPA |
| Axios | 1.6 | Cliente HTTP com interceptors |
| Recharts | 2.10 | Gráficos |
| Lucide React | 0.303 | Ícones SVG |
| date-fns | 3.0 | Utilitários de data |

### Backend

| Tecnologia | Versão | Papel |
|-----------|--------|-------|
| Node.js | 18+ | Runtime |
| Express | 4.18 | Framework HTTP |
| TypeScript | 5.3 | Tipagem estática |
| PostgreSQL | 14+ | Banco de dados relacional |
| `pg` | 8.11 | Driver PostgreSQL (SQL puro, sem ORM) |
| JWT (`jsonwebtoken`) | 9.0 | Autenticação |
| bcryptjs | 2.4 | Hash de senhas |
| Cheerio | 1.2 | Parsing de HTML (scraping SIGAA) |
| multer | 2.1 | Upload de arquivos |
| ts-node-dev | 2.0 | Hot reload em desenvolvimento |

### Infraestrutura

| Serviço | Uso |
|---------|-----|
| Vercel | Deploy do frontend (estático) |
| Railway | Deploy do backend + PostgreSQL |

---

## Arquitetura

```
┌─────────────────────────────────────────────────────────┐
│                      CLIENTE (Browser)                   │
│                                                          │
│   React SPA (Vite)                                       │
│   ├── Zustand (estado global)                            │
│   ├── React Router (navegação)                           │
│   └── Axios (HTTP + JWT interceptor)                     │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTP REST /api/*
                           │ (Authorization: Bearer <token>)
┌──────────────────────────▼──────────────────────────────┐
│                    BACKEND (Node.js)                      │
│                                                          │
│   Express 4                                              │
│   ├── middleware/auth.ts  ← verifica JWT                 │
│   ├── routes/index.ts     ← registra todas as rotas      │
│   ├── controllers/        ← lógica de negócio            │
│   └── services/sigaa/     ← scraper SIGAA                │
└──────────────────────────┬──────────────────────────────┘
                           │ SQL puro (pg)
┌──────────────────────────▼──────────────────────────────┐
│                   PostgreSQL (Railway)                    │
│   users, subjects, grades, attendance,                   │
│   assessments, notes, files, semesters,                  │
│   sigaa_connections, sigaa_sync_history, ...             │
└─────────────────────────────────────────────────────────┘
```

**Formato de resposta da API (envelope duplo):**
```json
{
  "success": true,
  "data": { ... }
}
```

> ⚠️ **IMPORTANTE para o grupo:** O backend sempre envolve a resposta em `{ success, data }`. No frontend, ao consumir qualquer endpoint, acesse `response.data.data.*` (não `response.data.*`).

---

## Estrutura de Pastas

```
academiq-web/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts          # Pool de conexão PostgreSQL
│   │   │   └── migrate.ts           # Criação de todas as tabelas (schema)
│   │   │
│   │   ├── controllers/             # Um arquivo por domínio
│   │   │   ├── authController.ts
│   │   │   ├── subjectsController.ts
│   │   │   ├── scheduleController.ts
│   │   │   ├── attendanceController.ts
│   │   │   ├── assessmentsController.ts
│   │   │   ├── gradesController.ts
│   │   │   ├── notesController.ts
│   │   │   ├── filesController.ts
│   │   │   ├── semestersController.ts
│   │   │   ├── dashboardController.ts
│   │   │   └── sigaaController.ts   # Orquestra o scraping do SIGAA
│   │   │
│   │   ├── middleware/
│   │   │   └── auth.ts              # Middleware JWT — protege rotas
│   │   │
│   │   ├── routes/
│   │   │   └── index.ts             # Centraliza todas as rotas da API
│   │   │
│   │   ├── services/
│   │   │   └── sigaa/               # Módulo de scraping do SIGAA
│   │   │       ├── index.ts         # Ponto de entrada
│   │   │       ├── sigaaSession.ts  # Gerenciamento de sessão HTTP
│   │   │       ├── sigaaParser.ts   # Parser genérico de HTML
│   │   │       ├── sigaaPortal.ts   # Acesso ao portal do estudante
│   │   │       ├── sigaaTurmaVirtual.ts  # Parsing de turma virtual
│   │   │       ├── sigaaScheduleParser.ts # Parser de horários
│   │   │       ├── sigaaCrypto.ts   # Criptografia AES-256-GCM de credenciais
│   │   │       └── types.ts         # Tipos TypeScript do SIGAA
│   │   │
│   │   ├── types/
│   │   │   └── index.ts             # Tipagens globais do backend
│   │   │
│   │   └── index.ts                 # Entry point do servidor Express
│   │
│   ├── .env.example                 # Template de variáveis de ambiente
│   ├── Procfile                     # Instrução de deploy para Railway
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── public/
│   │   ├── manifest.json            # Manifest PWA
│   │   ├── sw.js                    # Service Worker
│   │   ├── favicon.svg
│   │   └── icons/
│   │       ├── icon-192.png
│   │       └── icon-512.png
│   │
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── AppLayout.tsx    # Layout principal com sidebar
│   │   │   │   ├── Header.tsx       # Cabeçalho com busca e avatar
│   │   │   │   ├── Sidebar.tsx      # Navegação lateral
│   │   │   │   └── PrivateRoute.tsx # Guarda de rotas autenticadas
│   │   │   │
│   │   │   ├── ui/                  # Componentes reutilizáveis
│   │   │   │   ├── Button.tsx
│   │   │   │   ├── Input.tsx
│   │   │   │   ├── Card.tsx
│   │   │   │   ├── Modal.tsx
│   │   │   │   ├── Toast.tsx
│   │   │   │   └── Badge.tsx
│   │   │   │
│   │   │   └── mesh/
│   │   │       └── MeshBackground.tsx  # Orbes de cor animados (fundo)
│   │   │
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   ├── RegisterPage.tsx
│   │   │   │   └── InteractiveAvatar.tsx  # SVG que segue o cursor
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── SubjectsPage.tsx
│   │   │   ├── GradesPage.tsx
│   │   │   ├── AttendancePage.tsx
│   │   │   ├── CalendarPage.tsx
│   │   │   ├── NotesPage.tsx
│   │   │   ├── FilesPage.tsx
│   │   │   ├── ReportsPage.tsx
│   │   │   ├── SettingsPage.tsx
│   │   │   └── SigaaPage.tsx        # UI da integração SIGAA
│   │   │
│   │   ├── store/                   # Zustand stores
│   │   │   ├── authStore.ts         # Estado de autenticação
│   │   │   ├── themeStore.ts        # Estado do tema claro/escuro
│   │   │   ├── dashboardStore.ts    # Cache do dashboard
│   │   │   └── sigaaStore.ts        # Estado da integração SIGAA
│   │   │
│   │   ├── services/
│   │   │   └── api.ts               # Instância Axios + interceptors
│   │   │
│   │   ├── hooks/
│   │   │   └── useToast.ts          # Hook para notificações toast
│   │   │
│   │   ├── styles/
│   │   │   └── globals.css          # CSS variables, tema, glassmorphism
│   │   │
│   │   ├── types/
│   │   │   └── index.ts             # Tipos TypeScript compartilhados
│   │   │
│   │   ├── App.tsx                  # Definição de rotas React Router
│   │   └── main.tsx                 # Entry point React
│   │
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── vercel.json                  # Configuração de deploy Vercel
│
├── .claude/
│   └── CLAUDE.md                    # Instruções arquiteturais permanentes
│
├── PLANO_SIGAA.md                   # Plano de implementação da integração SIGAA
└── README.md
```

---

## Pré-requisitos

Antes de começar, certifique-se de ter instalado:

| Ferramenta | Versão mínima | Como verificar |
|-----------|--------------|----------------|
| **Node.js** | 18.x | `node --version` |
| **npm** | 9.x | `npm --version` |
| **PostgreSQL** | 14.x | `psql --version` |
| **Git** | qualquer | `git --version` |

> **Dica:** Use o [nvm](https://github.com/nvm-sh/nvm) para gerenciar versões do Node.js.

---

## Instalação e Configuração

### 1. Clonar o repositório

```bash
git clone https://github.com/seu-usuario/academiq-web.git
cd academiq-web
```

---

### 2. Configurar o banco de dados

Abra o psql ou o pgAdmin e crie o banco:

```sql
CREATE DATABASE academiq;
```

> Se quiser usar um nome diferente, lembre de atualizar o `DATABASE_URL` no `.env`.

---

### 3. Configurar o backend

```bash
cd backend
npm install
```

Copie o arquivo de exemplo de variáveis:

```bash
cp .env.example .env
```

Edite o `.env` com suas configurações (veja a seção [Variáveis de Ambiente](#variáveis-de-ambiente) para detalhes):

```env
PORT=3333
NODE_ENV=development
DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/academiq
JWT_SECRET=gere_uma_string_longa_e_aleatoria_aqui
JWT_REFRESH_SECRET=gere_outra_string_longa_e_aleatoria_aqui
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d
CORS_ORIGIN=http://localhost:5173
FRONTEND_URL=http://localhost:5173
```

Execute a migração para criar todas as tabelas:

```bash
npm run db:migrate
```

> Isso rodará o `src/config/migrate.ts` que cria **todas** as tabelas automaticamente. Não é necessário rodar scripts SQL manualmente.

---

### 4. Configurar o frontend

```bash
cd ../frontend
npm install
```

Crie o arquivo `.env.local`:

```bash
# frontend/.env.local
VITE_API_URL=http://localhost:3333/api
```

---

### 5. Rodar em desenvolvimento

Você precisará de **dois terminais abertos** — um para cada processo.

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
# Servidor rodando em http://localhost:3333
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
# Aplicação rodando em http://localhost:5173
```

Acesse **http://localhost:5173** no browser e crie sua conta.

---

## Variáveis de Ambiente

### Backend (`backend/.env`)

| Variável | Obrigatória | Descrição | Exemplo |
|----------|-------------|-----------|---------|
| `PORT` | Não | Porta do servidor Express | `3333` |
| `NODE_ENV` | Não | Ambiente (`development` / `production`) | `development` |
| `DATABASE_URL` | **Sim** | URL de conexão PostgreSQL | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | **Sim** | Segredo para assinar access tokens | string aleatória longa |
| `JWT_REFRESH_SECRET` | **Sim** | Segredo para assinar refresh tokens | string aleatória diferente |
| `JWT_EXPIRES_IN` | Não | Expiração do access token | `7d` |
| `JWT_REFRESH_EXPIRES_IN` | Não | Expiração do refresh token | `30d` |
| `CORS_ORIGIN` | **Sim** | URL permitida pelo CORS | `http://localhost:5173` |
| `FRONTEND_URL` | Não | URL base do frontend | `http://localhost:5173` |

> **Gerar segredos JWT seguros:**
> ```bash
> node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
> ```

### Frontend (`frontend/.env.local`)

| Variável | Obrigatória | Descrição | Exemplo |
|----------|-------------|-----------|---------|
| `VITE_API_URL` | **Sim** | URL base da API backend | `http://localhost:3333/api` |

> Em produção, substitua pelo URL do Railway: `https://seu-app.railway.app/api`

---

## Banco de Dados

O schema é gerenciado pelo arquivo `backend/src/config/migrate.ts`. Rode `npm run db:migrate` uma única vez para criar todas as tabelas.

### Tabelas Principais

| Tabela | Descrição |
|--------|-----------|
| `users` | Usuários com perfil e tema preferido |
| `semesters` | Períodos acadêmicos |
| `subjects` | Matérias com carga horária e mínimos |
| `schedule_slots` | Horários semanais por matéria |
| `attendance` | Registros de presença/falta |
| `assessments` | Avaliações (provas, trabalhos, etc.) |
| `grades` | Notas vinculadas a avaliações |
| `notes` | Anotações por matéria com tags |
| `files` | Metadados de arquivos enviados |
| `refresh_tokens` | Tokens de refresh válidos |

### Tabelas da Integração SIGAA

| Tabela | Descrição |
|--------|-----------|
| `sigaa_connections` | Credenciais criptografadas por usuário |
| `sigaa_sync_history` | Histórico de sincronizações |
| `sigaa_materials` | Materiais postados no SIGAA |

### Campos SIGAA nas tabelas existentes

As tabelas `subjects` e `attendance` possuem colunas extras prefixadas com `sigaa_` para armazenar dados originais do portal (ex: `sigaa_total_aulas`, `sigaa_presencas`, `sigaa_freq_pct`, `sigaa_faltas_sum`), usados para cálculos corretos de frequência quando os dados vêm do SIGAA.

---

## Scripts Disponíveis

### Backend

```bash
npm run dev          # Desenvolvimento com hot reload (ts-node-dev)
npm run build        # Compila TypeScript → dist/
npm start            # Inicia servidor compilado (produção)
npm run db:migrate   # Cria/atualiza schema do banco
```

### Frontend

```bash
npm run dev          # Dev server Vite em http://localhost:5173
npm run build        # Type-check + bundle de produção → dist/
npm run preview      # Preview do bundle de produção
```

---

## API — Referência Completa

**Base URL:** `http://localhost:3333/api`

**Autenticação:** Todas as rotas protegidas exigem o header:
```
Authorization: Bearer <accessToken>
```

**Formato de resposta:**
```json
{
  "success": true,
  "data": { ... }
}
```

---

### Autenticação

| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| `POST` | `/auth/register` | ❌ | Criar conta `{ name, email, password }` |
| `POST` | `/auth/login` | ❌ | Login `{ email, password }` → retorna tokens |
| `POST` | `/auth/refresh` | ❌ | Renovar access token `{ refreshToken }` |
| `POST` | `/auth/logout` | ✅ | Invalida refresh token |
| `GET` | `/auth/me` | ✅ | Retorna dados do usuário logado |
| `PUT` | `/auth/profile` | ✅ | Atualiza perfil `{ name, institution, course }` |

**Exemplo de login:**
```json
// POST /api/auth/login
// Body:
{ "email": "joao@email.com", "password": "minhasenha" }

// Resposta:
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "eyJ...",
    "user": { "id": "uuid", "name": "João", "email": "joao@email.com" }
  }
}
```

---

### Matérias

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/subjects` | Listar todas as matérias do usuário |
| `POST` | `/subjects` | Criar matéria |
| `GET` | `/subjects/:id` | Detalhe de uma matéria |
| `PUT` | `/subjects/:id` | Atualizar matéria |
| `DELETE` | `/subjects/:id` | Deletar matéria |

**Campos de criação:**
```json
{
  "name": "Cálculo I",
  "code": "MAT101",
  "professor": "Prof. Silva",
  "color": "#38BDF8",
  "workload_hours": 60,
  "hours_per_class": 2,
  "min_attendance_pct": 75,
  "min_grade": 60,
  "room": "Bloco A - 201",
  "semester_id": "uuid"
}
```

---

### Avaliações (Assessments)

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/assessments` | Listar (suporta `?upcoming=true`) |
| `POST` | `/assessments` | Criar avaliação |
| `PUT` | `/assessments/:id` | Atualizar |
| `DELETE` | `/assessments/:id` | Deletar |

---

### Notas (Grades)

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/grades` | Listar (suporta `?subject_id=`) |
| `POST` | `/grades` | Registrar nota `{ subject_id, title, value, weight, date }` |
| `PUT` | `/grades/:id` | Atualizar |
| `DELETE` | `/grades/:id` | Deletar |

---

### Frequência (Attendance)

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/attendance` | Listar (suporta `?subject_id=`) |
| `POST` | `/attendance` | Registrar `{ subject_id, date, status, notes }` |
| `PUT` | `/attendance/:id` | Atualizar |
| `DELETE` | `/attendance/:id` | Deletar |

> `status` aceita: `present`, `absent`, `justified`

---

### Horários

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/schedule` | Listar slots semanais |
| `POST` | `/schedule` | Criar slot `{ subject_id, day_of_week, start_time, end_time }` |
| `PUT` | `/schedule/:id` | Atualizar |
| `DELETE` | `/schedule/:id` | Deletar |

> `day_of_week`: `0` = Domingo, `1` = Segunda, ..., `6` = Sábado

---

### Anotações

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/notes` | Listar (suporta `?subject_id=&q=texto`) |
| `POST` | `/notes` | Criar `{ subject_id, title, content, tags, pinned }` |
| `PUT` | `/notes/:id` | Atualizar |
| `DELETE` | `/notes/:id` | Deletar |

---

### Arquivos

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/files` | Listar arquivos |
| `POST` | `/files/upload` | Upload (multipart/form-data) |
| `GET` | `/files/:id/download` | Download do arquivo |
| `DELETE` | `/files/:id` | Deletar |

---

### Semestres

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/semesters` | Listar semestres |
| `POST` | `/semesters` | Criar `{ name, start_date, end_date }` |
| `PUT` | `/semesters/:id` | Atualizar |
| `DELETE` | `/semesters/:id` | Deletar |

---

### Dashboard

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/dashboard` | Dados agregados: médias, faltas, horas, próximas avaliações |

---

### SIGAA

| Método | Rota | Descrição |
|--------|------|-----------|
| `POST` | `/sigaa/connect` | Conectar credenciais SIGAA |
| `POST` | `/sigaa/import` | Importar dados uma vez do SIGAA |
| `POST` | `/sigaa/sync` | Sincronizar dados (merge com existente) |
| `GET` | `/sigaa/status` | Status da conexão |
| `GET` | `/sigaa/history` | Histórico de sincronizações |
| `DELETE` | `/sigaa/disconnect` | Remover conexão SIGAA |

---

## Integração SIGAA

> Esta integração é específica para a instituição **CEFET-MG** (Centro Federal de Educação Tecnológica de Minas Gerais), que usa o portal SIGAA.

### O que é importado

| Dado | Descrição |
|------|-----------|
| Matérias | Nome, código, turma, professor, horário |
| Horários | Grade semanal de cada disciplina |
| Notas | Notas de avaliações e médias parciais |
| Frequência | Registros de presença e faltas com datas |
| Atividades | Provas e trabalhos agendados (aparecem no dashboard) |
| Materiais | Arquivos e posts do portal da turma virtual |

### Como funciona internamente

```
SigaaPage.tsx
    │  POST /api/sigaa/connect (CPF + senha)
    ▼
sigaaController.ts
    │  chama services/sigaa/
    ▼
sigaaSession.ts   → Abre sessão HTTP, faz login
sigaaPortal.ts    → Navega pelo portal do estudante
sigaaTurmaVirtual.ts → Acessa cada turma virtual
sigaaParser.ts    → Extrai dados dos HTMLs com Cheerio
sigaaCrypto.ts    → Criptografa credenciais (AES-256-GCM)
    │
    ▼
sigaaController.ts → Salva no PostgreSQL (upsert/merge)
```

### Credenciais

As credenciais (CPF e senha SIGAA) são **criptografadas com AES-256-GCM** antes de salvar no banco, usando a `JWT_SECRET` como chave de derivação. Nunca ficam salvas em texto puro.

### Deduplicação

O processo de importação usa lógica de upsert baseada em chave composta `(user_id, sigaa_code, sigaa_turma_id)` para evitar duplicação de matérias. Notas e frequências usam estratégia **delete-then-insert** por subject para garantir consistência.

### Cálculo de faltas (SIGAA)

> ⚠️ **Atenção:** O SIGAA registra algumas aulas com múltiplos períodos (ex.: 2 aulas por dia). O campo `sigaa_faltas_sum` armazena a soma real das ausências registradas no SIGAA, evitando o cálculo incorreto de `(total_aulas - presencas)` que inclui aulas futuras.

---

## Design System

### Conceito Visual

"Atmosférico e Etéreo" — inspirado em Linear, Arc Browser e Apple Vision OS. Fundo com orbes de cor animados (blur 120px), não imagens literais.

### Mesh Background

3 orbes com `position: fixed`, `filter: blur(120px)` e animação CSS `drift` (20–30s, infinite alternate):
- **Light:** tons de ciano suave e lavanda
- **Dark:** azul royal e índigo profundo

### Glassmorphism

```css
.glass-card {
  background: var(--bg-card);          /* rgba com ~75-80% opacidade */
  backdrop-filter: blur(20px);
  border: 1px solid var(--border);
  border-radius: 20px;
  box-shadow: 0 8px 32px var(--shadow-color);
}
```

### Paleta — CSS Variables

| Variable | Light | Dark |
|----------|-------|------|
| `--bg-primary` | `#F0F7FF` | `#0A1628` |
| `--bg-card` | `rgba(255,255,255,0.75)` | `rgba(15,31,61,0.80)` |
| `--accent` | `#38BDF8` | `#38BDF8` |
| `--text-primary` | `#1E3A5F` | `#E8F4FF` |
| `--success` | `#10B981` | `#10B981` |
| `--warning` | `#F59E0B` | `#F59E0B` |
| `--danger` | `#EF4444` | `#EF4444` |

> **Regra:** Nunca use cores hardcoded (`#hex` direto) em componentes. Sempre use as CSS variables via Tailwind ou `var(--nome)`.

### Tipografia

| Uso | Fonte | Weight |
|-----|-------|--------|
| Títulos / Display | Outfit | 600, 700 |
| Corpo | DM Sans | 400, 500 |
| Números / Mono | JetBrains Mono | 400, 500 |

### Animações (Framer Motion)

Todas as páginas usam **stagger** de entrada:

```tsx
const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } }
}
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } }
}
```

---

## Deploy

### Frontend → Vercel

1. Conecte o repositório ao [Vercel](https://vercel.com)
2. Configure o **Root Directory** como `frontend`
3. Adicione a variável de ambiente:
   ```
   VITE_API_URL=https://seu-backend.railway.app/api
   ```
4. O `frontend/vercel.json` já está configurado para SPA routing (redireciona tudo para `index.html`)

### Backend → Railway

1. Crie um novo projeto no [Railway](https://railway.app)
2. Adicione o repositório e configure o **Root Directory** como `backend`
3. Adicione um serviço **PostgreSQL** no mesmo projeto (Railway fornece a `DATABASE_URL` automaticamente)
4. Configure as variáveis de ambiente:
   ```
   DATABASE_URL=<fornecido pelo Railway>
   JWT_SECRET=<gere um segredo>
   JWT_REFRESH_SECRET=<gere outro segredo>
   CORS_ORIGIN=https://seu-frontend.vercel.app
   FRONTEND_URL=https://seu-frontend.vercel.app
   NODE_ENV=production
   ```
5. O `Procfile` já instrui o Railway a rodar `npm start` (que executa o build compilado)

> **Ordem de deploy:** Suba o backend primeiro, copie a URL gerada, depois configure o frontend com essa URL.

---

## Fluxo de Desenvolvimento

### Convenções

- **Rota nova no backend:** Criar controller → registrar em `routes/index.ts`
- **Estado novo no frontend:** Criar ou extender store Zustand em `store/`
- **Componente novo:** Sempre com Framer Motion na entrada, CSS variables para cores
- **Consumo de API:** Sempre `response.data.data.*` (envelope duplo)

### Cálculos importantes

```
// Limite de faltas por matéria
total_aulas = workload_hours / hours_per_class
max_faltas  = Math.floor(total_aulas * (1 - min_attendance_pct / 100))

// Média ponderada
media = Σ(nota × peso) / Σ(peso)

// Status de frequência (thresholds)
50% → aviso amarelo
75% → aviso laranja
90% → aviso vermelho
100%+ → reprovado por falta
```

### Fluxo de Auth

```
Login → { accessToken (7d), refreshToken (30d) }
         ↓
Axios interceptor injeta Bearer em toda requisição
         ↓
401 recebido → tenta POST /auth/refresh
         ↓ falhou
         Logout + redirect para /login
```

---

## Troubleshooting

### `CORS error` no browser

Verifique se `CORS_ORIGIN` no `.env` do backend corresponde **exatamente** à URL do frontend (incluindo porta e sem barra no final).

### `relation "users" does not exist`

A migração não foi executada. Rode:
```bash
cd backend && npm run db:migrate
```

### Frontend não consegue conectar ao backend

Verifique se `VITE_API_URL` no `.env.local` do frontend aponta para a porta certa (padrão: `http://localhost:3333/api`).

### Token expirado / loops de login

Limpe o `localStorage` e `sessionStorage` do browser e faça login novamente.

### `pg` connection error

Confirme que o PostgreSQL está rodando e que a `DATABASE_URL` tem o host/porta/senha corretos:
```bash
psql postgresql://postgres:SUA_SENHA@localhost:5432/academiq
```

### Erro na importação SIGAA

O scraper depende do HTML do SIGAA do CEFET-MG. Se o portal mudar sua estrutura, os parsers em `services/sigaa/` precisarão ser atualizados. Verifique os arquivos de dump de teste (`test-*.ts`) para debugar.

---

## Licença

Projeto de uso educacional/pessoal. Todos os direitos reservados aos autores.

---

<p align="center">
  Feito com ☕ e TypeScript
</p>
