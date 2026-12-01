# DevOps Control Center — Frontend (`dcc-frontend`)

Web console for the **DevOps Control Center (DCC)** — a lightweight, local-first developer workstation dashboard for monitoring host resources, managing Docker containers and images, inspecting live container logs, reviewing audit history, and configuring application settings.

## Tech Stack

- **Framework:** React 18 + TypeScript 5 + Vite 6
- **Styling & UI:** Tailwind CSS 3, Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-switch`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`
- **Routing:** React Router v6
- **Charts:** Lightweight memoized SVG sparkline charts (`src/components/charts/SparklineChart.tsx`)
- **Testing:** Vitest, React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`

## Features

- **System Overview (`/`)**
  - Live CPU, Memory, Disk, and Network RX/TX KPI cards with real-time Server-Sent Events (`GET /api/v1/system/metrics/stream`) and SVG sparkline history.
  - Host hardware & OS details card, mounted disk volumes breakdown table, Docker Engine summary card, and integrations status panel.
  - Non-blocking degraded banner when Docker Engine is offline so host telemetry continues uninterrupted.
- **Servers / Remote SSH Environments (`/servers` & TopBar Switcher)**
  - Add, test, edit, and delete remote Ubuntu/Linux SSH servers (`Public IP/Host`, custom `Port`, `Username`, and `Password`, `SSH Key Path`, or `Private Key` + optional passphrase).
  - **Test Connection** probes OS, kernel, Docker availability, latency, and pins the server's SHA-256 SSH host key fingerprint (TOFU).
  - **Environment Switcher** in the TopBar switches all Overview, Containers, Images, and Logs views between `Local Machine` and any saved SSH server.
- **VM Services & Journalctl (`/services`)**
  - Lists `systemd` units on the selected remote Linux server/VM (including VMs behind an SSH Jump Host), displays PID/Memory/Active state, and streams live `journalctl -f` logs over SSE.
- **CI/CD & Deploy Monitors (`/cicd`)**
  - Connects to Jenkins servers (with encrypted API tokens), lists jobs, triggers builds with confirmation, polls live build console output, and verifies **Jenkins Build + VM `systemd` Service + HTTP Health URL** in one view.
- **ArgoCD GitOps (`/argocd`)**
  - Connects to ArgoCD servers (Bearer token encrypted at rest), inspects application `Sync` & `Health` status, and triggers GitOps sync with confirmation.
- **Containers (`/containers`)**
  - Search by name, image, or short ID; filter by state (`All`, `Running`, `Stopped`) with live counts.
  - Live CPU and memory statistics for running containers.
  - Lifecycle actions: Start (immediate), Stop and Restart (guarded by confirmation modals).
  - Slide-over Container Detail Drawer displaying mounts, ports, networks, environment variable keys (values redacted by backend), and labels.
- **Images (`/images`)**
  - Search local Docker images by repository, tag, or short ID.
  - Pull Image modal with strict client-side image reference validation and command output preview.
  - Remove Image confirmation modal with optional `force` removal flag.
- **Centralized Log Viewer (`/logs`)**
  - Container selector (supports deep links via `/logs?container=<id>`), tail line limit selector, and static tail fetch.
  - Live SSE log streaming (`GET /api/v1/logs/containers/{id}/stream`) with Connect, Pause/Resume (buffers incoming lines), and Disconnect controls.
  - Client-side keyword search, stream filtering (`all`, `stdout`, `stderr`), auto-scroll toggle, line-wrap toggle, copy-to-clipboard, clear, and a bounded 2,000-line in-memory buffer.
- **Audit History (`/audit`)**
  - Paginated table of recorded backend operations with action and status (`SUCCESS` / `FAILED`) filtering.
- **Settings & Integrations (`/settings`)**
  - Persisted configuration form (`metricsIntervalSeconds`, `metricsHistorySize`, `defaultLogTail`, `dockerCommandTimeoutSeconds`, `dockerCliPath`, `theme`) with client-side validation and Dark / Light / System theme synchronization.
  - Integrations roadmap showing active local providers and planned Jenkins (Phase 4) and ArgoCD (Phase 5) slots.

## Prerequisites

- **Node.js** 20+ (tested on Node v22)
- **npm** 10+
- Running **`dcc-backend`** instance on `http://127.0.0.1:8080` (optional for unit tests, required for live data)

## Local Development Setup

```bash
cd dcc-frontend
npm install
```

> **Windows PowerShell Note:** If PowerShell script execution policy blocks `npm.ps1` / `npx.ps1`, run `npm.cmd` and `npx.cmd` instead.

Start the Vite development server (binds to `http://127.0.0.1:5173` and proxies `/api` to `http://127.0.0.1:8080`):

```bash
npm run dev
```

## Environment Configuration

Copy `.env.example` to `.env` if you want to customize the backend API URL:

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8080` | Base URL for REST and SSE requests. Set to an empty string (`VITE_API_BASE_URL=`) to route requests through the Vite dev server proxy (`/api`). |

## Build, Typecheck & Test Commands

```bash
# TypeScript typecheck
npx tsc --noEmit

# Run Vitest unit & component test suite once
npm test -- --run

# Production build (outputs to dist/)
npm run build

# Preview production bundle locally
npm run preview
```

## Project Architecture

```text
src/
├── components/
│   ├── charts/        # Memoized SVG sparkline charts
│   ├── common/        # DockerOfflineBanner, ErrorState, EmptyState, StatusBadge
│   ├── layout/        # Persistent Sidebar, TopBar status bar, AppShell
│   └── ui/            # Accessible shadcn/ui primitives (Button, Card, Dialog, ConfirmDialog, Drawer, etc.)
├── contexts/          # AppStatusContext (health, Docker status, theme/settings sync) & ToastContext
├── hooks/             # useMetricsStream & useLogStream SSE lifecycle hooks
├── lib/               # Typed REST/SSE API client, formatters, validators, theme helper
├── pages/             # Overview, Containers, Images, Logs, Audit, Settings
├── test/              # Vitest + React Testing Library test suite
└── types/             # TypeScript DTO contracts matching dcc-backend ApiResponse<T>
```
