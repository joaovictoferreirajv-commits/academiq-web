# AcademiQ Web — Instruções Permanentes para Claude Code

> Este arquivo é lido automaticamente em toda sessão. Contém as decisões arquiteturais,
> regras de design e convenções do projeto. Siga tudo aqui antes de escrever qualquer código.
>
> **MIGRAÇÃO:** Este projeto é a versão web do AcademiQ, anteriormente um app Electron.
> NÃO existe Electron neste projeto. Tudo roda no browser.

---

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 18 + TypeScript + Vite (build estático, SEM Electron) |
| Estilos | Tailwind CSS 3 + CSS Variables para temas |
| Animações | Framer Motion (obrigatório em todas as transições) |
| Estado | Zustand |
| Roteamento | react-router-dom 6 |
| HTTP | Axios com interceptors de auth |
| Backend | Node.js + Express 4.18 + TypeScript |
| Banco | PostgreSQL via `pg` (sem ORM, SQL puro) |
| Auth | JWT — access token (7d) + refresh token (30d) |
| Notificações | Web Notifications API + Push API (NÃO Electron IPC) |
| Deploy | Frontend: Vercel — Backend: Railway |

---

## REGRAS CRÍTICAS

### NÃO existe Electron neste projeto
- NENHUMA referência a Electron, main.js, preload.js, contextBridge, IPC
- NENHUM `window.electronAPI`
- NENHUM `nodeIntegration` ou `contextIsolation`
- File picker usa `<input type="file">` padrão do HTML
- Notificações usam `Notification` API do browser
- Não existe barra de título customizada — é um site normal

### Envelope de resposta da API
O backend envolve TODA resposta em `{ success: boolean, data: {...} }`.
Portanto, ao consumir no frontend:
```ts
// ❌ ERRADO
const token = response.data.accessToken;

// ✅ CORRETO
const token = response.data.data.accessToken;
```
Esse padrão se aplica a TODAS as rotas. Sempre acessar `data.data.*`.

### Responsividade
O app DEVE funcionar em desktop, tablet e mobile.
Usar breakpoints do Tailwind: `sm:`, `md:`, `lg:`, `xl:`.
Mobile-first: escrever o CSS base para mobile, depois adaptar para telas maiores.

---

## Identidade Visual

### Conceito
"Atmosférico e Etéreo" — fundo com orbes de cor animados (blur 90px+), não imagens literais.
Referências: Linear, Arc Browser, Apple Vision OS.

### Mesh Background
- 3 orbes animados com `position: fixed` e `filter: blur(120px)`
- Animação `drift` com `@keyframes`, duração 20-30s, infinite alternate
- Light: tons de ciano suave e lavanda
- Dark: azul royal e índigo profundo
- `z-index: 0` — todo conteúdo fica acima

### Glassmorphism (frosted glass)
```css
.glass-card {
  background: var(--bg-card);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--border);
  border-radius: 20px;
  box-shadow:
    inset 0 1px 0 0 rgba(255,255,255,0.05),
    inset 1px 0 0 0 rgba(255,255,255,0.02),
    0 8px 32px var(--shadow-color);
}
```
Aplicar pseudo-elemento `::after` com SVG noise em `opacity: 0.025`.

### Paleta Light
```
--bg-primary:      #F0F7FF
--bg-secondary:    #FFFFFF
--bg-card:         rgba(255,255,255,0.75)
--border:          rgba(186,220,255,0.6)
--text-primary:    #1E3A5F
--text-secondary:  #4A7AA8
--text-muted:      #8AAFC8
--accent:          #38BDF8
--accent-hover:    #0EA5E9
--accent-glow:     rgba(56,189,248,0.25)
--success:         #10B981
--warning:         #F59E0B
--danger:          #EF4444
```

### Paleta Dark
```
--bg-primary:      #0A1628
--bg-secondary:    #0F1F3D
--bg-card:         rgba(15,31,61,0.80)
--border:          rgba(56,189,248,0.12)
--text-primary:    #E8F4FF
--text-secondary:  #7BAFD4
--text-muted:      #3D6080
--accent:          #38BDF8
--accent-hover:    #7DD3FC
--accent-glow:     rgba(56,189,248,0.20)
```

### Tipografia
```
Display/Títulos:  'Outfit' (weights 600, 700)
Corpo:            'DM Sans' (weights 400, 500)
Números/Mono:     'JetBrains Mono' (weight 400, 500)
```
Importar via Google Fonts no `index.html`.

### Labels e Microcopy
Labels em `text-transform: uppercase`, `font-size: 0.65rem`, `letter-spacing: 0.08em`, `color: var(--text-muted)`.
Classe utilitária: `.label-caps`.

### Tipografia Editorial para Métricas
Números grandes (notas, médias, contadores):
```css
font-size: 4.5rem;
font-weight: 300;
letter-spacing: -0.04em;
font-family: 'Outfit', sans-serif;
```

### Efeito Shine nos Botões Primários
```css
.btn-primary::before {
  content: '';
  position: absolute;
  top: 0; left: -100%;
  width: 100%; height: 100%;
  background: linear-gradient(120deg, transparent, rgba(255,255,255,0.4), transparent);
  transition: 0.5s;
}
.btn-primary:hover::before { left: 100%; }
.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 20px var(--accent-glow);
}
```

### Animação de Troca de Tema
Overlay `position:fixed` com gradiente animado de dia→noite (0.8s total).
Implementar com Framer Motion `AnimatePresence`.

### Avatar Interativo (Tela de Login)
- SVG com personagem sentado no computador
- Cabeça e pupilas seguem o cursor via `requestAnimationFrame` + lerp
- Lerp cabeça: `0.08` | Lerp pupilas: `0.12`
- Rotação máxima: `±25deg`
- Piscar aleatório: a cada `2500~5500ms`

---

## Dashboard Bento Grid

Layout assimétrico:
```
┌─────────────────────┬─────────────┐
│                     │  Média      │
│   Calendário Mensal │  Geral      │
│   (col-span-2)      ├─────────────┤
│                     │  Faltas     │
├──────────┬──────────┴─────────────┤
│ Próximas │  Horas esta semana     │
│ Tarefas  │  (barras animadas)     │
└──────────┴────────────────────────┘
```

```css
display: grid;
grid-template-columns: repeat(3, 1fr);
grid-template-rows: 280px 200px;
gap: 14px;
```

Em mobile: `grid-template-columns: 1fr;` — tudo empilhado.

Toda a página entra com stagger:
```tsx
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }
```

---

## Estrutura de Pastas

```
academiq-web/
├── .claude/
│   └── CLAUDE.md
├── backend/
│   ├── src/
│   │   ├── config/          # database.ts, migrate.ts
│   │   ├── middleware/       # auth.ts
│   │   ├── controllers/     # authController, subjectsController, etc
│   │   ├── routes/          # auth.ts, subjects.ts, etc → index.ts
│   │   └── types/
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── public/
│   │   ├── manifest.json    # PWA manifest
│   │   └── icons/           # PWA icons
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/      # AppLayout, Sidebar, Header
│   │   │   ├── ui/          # Button, Input, Modal, Toast, Card
│   │   │   └── mesh/        # MeshBackground
│   │   ├── pages/
│   │   │   ├── auth/        # LoginPage, RegisterPage
│   │   │   ├── CalendarPage.tsx
│   │   │   ├── SubjectsPage.tsx
│   │   │   ├── GradesPage.tsx
│   │   │   ├── AttendancePage.tsx
│   │   │   ├── NotesPage.tsx
│   │   │   ├── FilesPage.tsx
│   │   │   ├── ReportsPage.tsx
│   │   │   └── SettingsPage.tsx
│   │   ├── store/           # authStore, themeStore
│   │   ├── services/        # api.ts (Axios)
│   │   ├── hooks/
│   │   ├── styles/          # globals.css
│   │   └── types/
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.ts
│   ├── vite.config.ts
│   └── tsconfig.json
└── README.md
```

---

## Rotas da API (Backend)

### Auth
```
POST   /api/auth/register     { name, email, password }
POST   /api/auth/login         { email, password }
POST   /api/auth/refresh       { refreshToken }
GET    /api/auth/me            (header: Authorization)
```

### Matérias
```
GET    /api/subjects
POST   /api/subjects           { name, code, professor, color, workload_hours, hours_per_class, min_attendance_pct, min_grade, room, semester_id }
PUT    /api/subjects/:id
DELETE /api/subjects/:id
```

### Notas
```
GET    /api/grades?subject_id=
POST   /api/grades             { subject_id, title, value, weight, date, notes }
PUT    /api/grades/:id
DELETE /api/grades/:id
```

### Frequência
```
GET    /api/attendances?subject_id=
POST   /api/attendances        { subject_id, date, status, notes }
PUT    /api/attendances/:id
DELETE /api/attendances/:id
```

### Notas de Texto
```
GET    /api/notes?subject_id=&q=
POST   /api/notes              { subject_id, title, content, tags, pinned }
PUT    /api/notes/:id
DELETE /api/notes/:id
```

### Dashboard
```
GET    /api/dashboard          → médias, faltas, horas, próximas avaliações
```

### Assessments (provas/trabalhos)
```
GET    /api/assessments?upcoming=true
POST   /api/assessments
PUT    /api/assessments/:id
DELETE /api/assessments/:id
```

Todas as rotas (exceto auth) precisam do middleware de autenticação.
Resposta sempre em `{ success: true, data: {...} }`.

---

## Autenticação — Fluxo Completo

### Login
1. POST `/api/auth/login` → backend retorna `{ success, data: { accessToken, refreshToken, user } }`
2. Se "Manter conectado" marcado → salvar em `localStorage`
3. Se não marcado → salvar em `sessionStorage`
4. Axios interceptor injeta `Authorization: Bearer <token>` em toda requisição
5. Se 401 → tentar refresh → se falhar → logout

### Token helper
```ts
function getToken(key: string): string | null {
  return localStorage.getItem(key) || sessionStorage.getItem(key);
}
```

### Logout
Limpar AMBOS localStorage e sessionStorage.

---

## Cálculos Acadêmicos

### Faltas
```
total_aulas = workload_hours / hours_per_class
max_faltas = Math.floor(total_aulas * (1 - min_attendance_pct / 100))
faltas_restantes = max_faltas - faltas_registradas
```
Cada matéria tem carga horária individual → limites de faltas diferentes.

### Média Ponderada
```
media = Σ(nota * peso) / Σ(peso)
```

### Alertas progressivos de faltas
- 50% do limite: aviso amarelo
- 75% do limite: aviso laranja
- 90% do limite: aviso vermelho

---

## Checklist Antes de Cada Commit

- [ ] CSS variables usadas (não cores hardcoded)
- [ ] Framer Motion em todas as transições
- [ ] Efeito shine nos botões primários
- [ ] Cards com frosted glass + noise
- [ ] NENHUMA referência a Electron
- [ ] Responsivo em mobile, tablet e desktop
- [ ] Erros de conexão mostram toast amigável
- [ ] `data.data.*` nos consumos da API (envelope duplo)
- [ ] Fontes Google carregadas (Outfit, DM Sans, JetBrains Mono)
