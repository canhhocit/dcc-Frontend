# DevOps Control Center - Frontend

Giao diện web React cho DevOps Control Center (DCC), hỗ trợ giám sát hệ thống,
quản lý Docker, vận hành máy Linux từ xa, Jenkins, ArgoCD và xem audit log.

Phiên bản: `0.1.0`

## Tính năng

- Tổng quan realtime: CPU, RAM, disk, network và lịch sử telemetry bằng SSE.
- Quản lý container và image Docker trong cùng một màn hình `/docker`.
- Docker volumes, tìm kiếm Docker Hub, inspect container và lifecycle action.
- SSH environment: thêm, test, sửa và xóa máy Linux/Ubuntu.
- Chuyển môi trường local/remote mà không reload toàn bộ application.
- Quản lý systemd service và journalctl trên máy remote.
- Jenkins connection, job/build, live console và deployment monitor.
- ArgoCD connection, application health/sync status và trigger sync.
- Cloud Apps: tổng hợp Vercel, Render, Neon và Supabase theo nhóm FE/BE/DB, bao gồm
  trạng thái resource, health-check và redeploy Vercel/Render.
- Container log snapshot và live stream với search, filter và auto-scroll.
- Audit history với bộ lọc action/status và phân trang.
- Cài đặt hệ thống, theme và chuyển đổi giao diện English/Vietnamese.

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| UI framework | React 18 |
| Ngôn ngữ | TypeScript 5 |
| Build tool | Vite 6 |
| Styling | Tailwind CSS 3 |
| Component primitives | Radix UI |
| Routing | React Router 6 |
| Icons | Lucide React |
| Test | Vitest, Testing Library, jsdom |

## Yêu cầu

- Node.js 20 trở lên
- npm 10 trở lên
- Backend `dcc-backend` chạy tại `127.0.0.1:8080` khi cần dữ liệu realtime

## Chạy ứng dụng

Cài dependency:

```powershell
cd dcc-frontend
npm install
```

Chạy development server:

```powershell
npm run dev
```

Frontend mặc định chạy tại `http://127.0.0.1:5173`.

Nếu PowerShell chặn `npm.ps1` hoặc `npx.ps1`, dùng các lệnh suffix:

```powershell
npm.cmd run dev
npx.cmd vitest --run
```

## Cấu hình API

Tạo file `.env` từ mẫu:

```powershell
Copy-Item .env.example .env
```

| Biến môi trường | Mặc định | Mô tả |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8080` | Base URL cho REST và SSE |

Để dùng Vite proxy thay vì gọi backend trực tiếp:

```env
VITE_API_BASE_URL=
```

Trong development, `/api` được forward tới `http://127.0.0.1:8080`.

## Các trang chính

| Route | Chức năng |
| --- | --- |
| `/` | Tổng quan host, Docker và metrics realtime |
| `/servers` | Quản lý SSH/local environments |
| `/services` | Systemd service và VM log |
| `/docker` | Container, image, volume và Docker Hub |
| `/logs` | Container log snapshot và SSE |
| `/cicd` | Jenkins và deployment monitors |
| `/cloud-apps` | Kết nối và resource cloud FE/BE/DB |
| `/argocd` | ArgoCD applications và sync |
| `/audit` | Lịch sử audit |
| `/settings` | Cài đặt, theme và ngôn ngữ |

Các route `/containers` và `/images` cũ được redirect sang `/docker?tab=containers`
và `/docker?tab=images`.

## Scripts

```powershell
# TypeScript typecheck
npm run typecheck

# Chạy test một lần
npm test -- --run

# Typecheck và build production bundle
npm run build

# Preview bundle production
npm run preview
```

Build output nằm trong thư mục `dist/`.

## Cấu trúc source

```text
src/
├── components/
│   ├── charts/       # Sparkline và visualization
│   ├── common/       # Empty/error/offline state
│   ├── layout/       # App shell, sidebar và top bar
│   └── ui/           # Button, dialog, drawer và primitive UI
├── contexts/         # Environment, status, toast và language
├── hooks/            # Metrics/log SSE hooks
├── lib/              # API client, formatter và validator
├── pages/            # Feature pages
├── test/             # Unit/component tests
└── types/            # DTO TypeScript
```

## Kiểm thử

```powershell
npm test -- --run
npm run typecheck
npm run build
```

## Đóng gói cùng backend

Frontend có thể được build và nhúng vào backend:

```powershell
cd dcc-backend
.\scripts\package-windows.ps1 -BundleFrontend
```

Script build `dcc-frontend`, copy `dist/` vào Spring static resources,
rồi tạo fat JAR tại `dcc-backend/dist/dcc-backend-0.1.0.jar`.

Khi frontend đã được bundle, backend tự forward các route React sang `index.html`
và có thể chạy như một ứng dụng desktop/web local đơn.
