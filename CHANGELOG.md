# Changelog

All notable changes to **PrasaTek NetLab** by **PrasaTek System Solutions** are documented in this file.

## [Unreleased]
- Future releases, curriculum additions, and platform enhancements will be documented here.

## [2.5.0] - 2026-12-23

### Added — SEO, PWA, Browser Configuration, Social Previews & Error Pages
- **Website Root Files**: Added `public/robots.txt`, `public/sitemap.xml` (14 verified public routes only), `public/manifest.json`, `public/site.webmanifest`, `public/browserconfig.xml`, `public/humans.txt`, `public/changelog.md`, `public/404.html`, and `public/500.html`.
- **Favicon & PWA Icon Suite**: Generated `favicon.ico` (16/32/48 multi-size), `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png` (180x180), `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png` (15% safe-zone margin), and `mstile-150x150.png` directly from the official PrasaTek NetLab logo (`public/assets/aistudio/logo_fafb7d08.png`).
- **PWA Service Worker & In-App Install Prompt**: Added zero-dependency `public/sw.js` caching only public static app-shell assets while strictly bypassing `/api/*`, `/admin/*`, authenticated headers, and Firebase/Google Auth/Firestore traffic. Added `PWAInstallButton` (`src/components/PWAInstallButton.tsx`) in `Navbar.tsx` with `beforeinstallprompt` support and iOS Safari Add to Home Screen instructions.
- **Open Graph, Twitter/X Cards & Route SEO**: Upgraded `index.html` with canonical URL, complete Open Graph & Twitter metadata targeting `https://netlab.prasatek.lk/og-image.png`, browser tile config, and Schema.org `WebApplication` JSON-LD. Added `src/utils/seoMeta.ts` to update per-route titles, descriptions, canonical URLs, and `noindex, nofollow` on `/admin` and `404` views.
- **Branded 404 & 500 Error Handling**: Added `ErrorPage.tsx` and `ErrorBoundary.tsx` wrapping `<App />` in `src/main.tsx`, updated `parseAppRoute()` to route unknown URLs to the branded in-app 404 screen, and added global Express error handlers in `src/server/apiApp.ts` and `server.ts` that never expose stack traces or internal secrets.

### Improved — Unified Virtual Office Builder & Vercel Static Headers
- **Unified Virtual Office Workspace**: Integrated unified Network & CCTV department floor-plan workspace, 10-category searchable device panel, validated cross-department/cross-floor/cross-system linking, BFS reachability-based NVR camera discovery, Global Office View, Connection Manager, and Global Device Inventory inside the Virtual Office Builder without modifying standalone simulators.
- **Vercel Headers & Rewrite Safety**: Updated `vercel.json` to preserve existing serverless API bundling and rewrites while adding explicit `Content-Type`, `Cache-Control`, `Service-Worker-Allowed`, and security headers plus static-file exclusions on the SPA catch-all rewrite.

### Fixed
- **NVR Camera Reachability Check**: Ensured `assignCameraToNvr()` validates live graph reachability before returning success on already-registered cameras so disconnected bridge links immediately fail assignment checks.

## [2.4.0] - 2026-12-18

### Fixed — Vercel Serverless API Bundling & Admin Telemetry Resilience
- **Vercel `/api/index` Bundle**: Added `scripts/buildApiBundle.mjs` (invoked automatically in `npm run build`) to compile `src/server/apiApp.ts` into `api/_apiAppBundle.mjs` and include it in `vercel.json` (`functions["api/index.ts"].includeFiles`), eliminating `ERR_MODULE_NOT_FOUND` on Vercel Node serverless deployments.
- **Firebase Admin & Firestore Fallback**: Hardened `src/services/adminService.ts` and `AdminDashboard.tsx` with HTTP response validation on `/api/health`, forced token claim refreshes, graceful fallback queries when Admin SDK credentials are absent in local/preview environments, and non-blocking Admin Courses / Lessons / Quizzes workflows.

### Added & Fixed — Dynamic Guided Mode (`A–H`), Printer & Firewall Upgrades, and CCTV Startup / Cabling
- **Dynamic Guided Mode (`GUIDED MODE`)**: Replaced the single fixed beginner toggle with `GuidedTaskSelectorModal.tsx` organizing **12 dynamically-validated tasks** across **Categories `A–H`** (`Basic Networking`, `Printer Networking`, `File Sharing (SMB/FTP)`, `Server Config`, `Firewall & Security`, `Routing & IP Config`, `Network Troubleshooting`, `Advanced Networking`), including **Show Required Devices First** canvas readiness checks, additive `+ Place` buttons, and Switch/Restart controls.
- **Printer & Firewall ACL Upgrades**: Added wireless `wlan0` interface support (`deviceFactory.ts`), printer discovery/queue/paper refill actions, and top-down ACL priority `Move Up` / `Move Down` ordering plus an **ACL Rule Order Tester** in `DeviceConfigModal.tsx` backed by exported `evaluateAcls()`.
- **CCTV Lab Startup Screen, Cable Picker & 7-Mode Guided Install**: Removed automatic sample creation on `/cctv` in favor of an explicit 3-option `CctvStartupScreen.tsx` (Sample Project, Blank Project, Saved Projects), fixed the `CctvCanvas.tsx` port-picker `mouseup->click` dismissal race with `Escape` cancellation and compatible port highlighting, and expanded `cctvGuidedSteps.ts` to 7 non-destructive CCTV installation tracks.

## [2.3.0] - 2026-12-17

### Added — Network Simulator Advanced Upgrade & Dedicated CCTV Lab
- **HTTP/HTTPS, Real FTP & SMB File Sharing**: Upgraded `simulationEngine.ts` and `DeviceConfigModal.tsx` with HTTPS (:443 TLS) protocol switching, interactive FTP client file Upload/Download, and SMB File Sharing (`Public`, `IT-ReadOnly`, custom folders, read/read-write enforcement).
- **Live IP Assistant & Cable/Connection Assistant**: Added `ipAssistant.ts` (IPv4/IPv6 validation, live subnet/range breakdown, duplicate IP & wrong-subnet gateway warnings, collapsible Quick Subnet Calculator) and `cableAssistant.ts` (EN/SI cable & port recommendations).
- **Canvas Ergonomics**: Added **Fit to Screen**, right-click device/canvas context menu (Inspect, Rename inline, Connect, Power On/Off, Copy, Duplicate, Delete, Paste, Grid Snap), and guided canvas highlight pulses.
- **14 Network Templates & Guided Setup Mode**: Added 14 pre-wired templates (`src/data/networkTemplates.ts`) and interactive **Guided Setup Mode** (`guidedSetupEngine.ts`, `GuidedSetupPanel.tsx`) with 12 validated EN/SI steps, WHY explanations, Pause/Resume/Next/Previous/Stop, and direct modal shortcuts.
- **Dedicated CCTV Lab (`/cctv`)**: Added separate CCTV Lab architecture (`src/types/cctv.ts`, `src/models/cctvCatalog.ts`, `src/engine/cctvEngine.ts`, `src/data/cctvGuidedSteps.ts`, `src/components/cctv/*`) with 15 CCTV device types, 4 system modes (Analog, IP + PoE Switch, Direct PoE NVR, Hybrid DVR), PoE budget enforcement, HDD SATA format gating, 11-step Guided Installation, and simulated `1/4/9/16` **Camera Preview Wall** with real offline/recording diagnostics.
- **Project Separation & Security Rules**: Extended `NetLabProject` (`projectType: 'network' | 'cctv'`, optional `cctvTopology`) and `firestore.rules` / `firebase-blueprint.json` with full backward compatibility for existing projects.

## [2.2.0] - 2026-12-17

### Added — Production Admin & Super Admin Management System
- **Custom-Claim Role Authentication**: Unified sign-in flow refreshes Firebase ID tokens (`getIdTokenResult(true)`), enforces `admin === true` and `superAdmin === true` Custom Claims, and automatically routes admins/super-admins to `/admin` and students to `/`.
- **First Super Admin Bootstrap CLI (`scripts/create-super-admin.js`)**: Idempotent Firebase Admin SDK script granting initial `{ admin: true, superAdmin: true }` claims on an existing Firebase Auth account with `system/bootstrap` duplication protection.
- **Full Admin & Super Admin Dashboard (`src/components/admin/`)**: 12 protected routes (`/admin`, `/admin/users`, `/admin/roles`, `/admin/courses`, `/admin/lessons`, `/admin/quizzes`, `/admin/students`, `/admin/certificates`, `/admin/announcements`, `/admin/reports`, `/admin/audit-logs`, `/admin/settings`).
- **Server-Side Admin API (`server.ts`, `src/server/firebaseAdmin.ts`)**: Express + Vite server providing ID token & claim-verified user management, role assignment, account enable/disable/deletion, server-graded managed quizzes (`/quizKeys` answer protection), and immutable `/auditLogs`.
- **Student Dashboard Announcements & Runtime Settings**: Live Super Admin announcements banner and maintenance/registration runtime controls synced via Firestore.

## [2.1.0] - 2026-12-17

### Fixed — Firebase, Firestore & Security Rules
- Eliminated race conditions between `registerWithEmail()` and `onAuthStateChanged` using per-UID profile lock synchronization (`inFlightProfileSync`) and `waitForAuthenticatedUser()`.
- Fixed misleading `permission-denied` error message that blamed `/users/{uid}` for failures originating from other collections; added exact path reporting in `classifyFirebaseError()`.
- Isolated `loadSharedWithMeProjects()` in `hydrateAccountData()` so optional collaboration queries never block user profile or personal cloud project loading.
- Updated `loadCourseOverrides()` to query `where('published', '==', true)` for non-admin callers so Firestore queries match `resource.data.published == true` security rules cleanly.
- Fixed `App.tsx` language switcher effect dependency so switching between English and Sinhala never re-subscribes to Firebase Auth or drops active workspace/academy progress.
- Enforced strict Firebase Auth Custom Claim (`request.auth.token.admin == true`) authorization on both `firestore.rules` and `checkIsAdmin()` instead of trusting client profile role fields or querying missing `/admins/{uid}` docs.
- Added full `simulationSettings` (`mode`, `speed`, `gridSnap`) round-trip persistence across auto-save, manual save, Save As, and reopen.

### Improved — Guest Project Migration
- Added deterministic cloud IDs (`mig_<localId>`) to prevent duplicate uploads when retrying migrations.
- Added server-verified upload checks (`getDocFromServer`) before deleting any local guest project.
- Added per-project migration progress states (`pending`, `uploading`, `verifying`, `migrated`, `failed`), individual error feedback, and a **Retry Failed** action in `Dashboard.tsx`.

### Added — Repository & Academy Subcollection Sync
- Added `/users/{uid}/progress/academy`, `/users/{uid}/bookmarks/{lessonId}`, and `/users/{uid}/notes/{lessonId}` Firestore sync alongside `users/{uid}.learningProgress`.
- Added `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `LICENSE`, and hardened `firestore.rules` / `firebase-blueprint.json`.

## [2.0.0] - 2026-12-16

### Added — Bilingual Networking Academy & Simulator Expansion
- Added complete 10-level, 90-lesson bilingual **Sinhala (`සිංහල`)** and **English** Academy curriculum.
- Added 15 interactive SVG network architecture diagrams (`LessonDiagram.tsx`), randomized quizzes across 6 question formats, 9 simulator-validated interactive labs (`labValidator.ts`), bookmarks, notes, streaks, achievements, and PrasaTek NetLab Academy completion certificates.
- Expanded Network Tools modal (`Subnet`, `VLSM`, `IP Planner`, `Binary/Hex Converter`, `Protocol Reference`, `Bilingual Glossary`, `DHCP Scope`, `MAC Lookup`, `Packet Analyzer`, `Platform Docs`).
- Added Vercel SPA configuration (`vercel.json`) and automated verification suite (`scripts/verifyApp.ts`).
