<div align="center">
  <img src="public/assets/aistudio/logo_fafb7d08.png" alt="PrasaTek NetLab Official Logo" width="96" />

  # PrasaTek NetLab

  **Advanced Online Network Simulator & Bilingual Networking Learning Platform**

  *Developed by **PrasaTek System Solutions***

  [![Built with React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
  [![Firebase](https://img.shields.io/badge/Firebase-13.5-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
</div>

---

## 1. Project Title
**PrasaTek NetLab** — Browser-Based Network Simulation Workspace & Bilingual Networking Academy.

## 2. PrasaTek Branding
- **Product Name**: PrasaTek NetLab
- **Developer / Organization**: PrasaTek System Solutions
- **Official Logo**: Preserved at `public/assets/aistudio/logo_fafb7d08.png` across the navigation header, dashboard, authentication dialogs, and course completion certificates.
- **Themes**: Professional Dark & Light engineering themes (`src/index.css`).

## 3. Project Description
**PrasaTek NetLab** combines an interactive, Packet-Tracer-style browser network simulator with a structured **10-Level, 90-Lesson Bilingual Networking Academy** in **Sinhala (`සිංහල`)** and **English**. Students, educators, and network engineers can design multi-layer topologies, execute Cisco IOS-inspired CLI commands, trace real simulated packets, calculate VLSM/subnets, and earn verified **PrasaTek NetLab course completion certificates**—without installing desktop software.

## 4. Project Overview
PrasaTek NetLab runs completely in modern web browsers as a React Single-Page Application backed by **Firebase Authentication** and **Cloud Firestore** (`netlab-7c157`). Users can explore immediately in **Guest Mode** (with local browser persistence and JSON export/import) or sign in to synchronize projects, learning progress, quiz attempts, personal notes, bookmarks, and certificates across devices.

---

## 5. Main Features

### Implemented Features (Verified in Codebase)
- Interactive drag-and-drop **Network Simulator** (`/` / `/simulator`) with zoom, pan, fit-to-screen, grid snap, multi-selection, right-click context menu, inline rename, duplicate, copy/paste, undo/redo, and device grouping.
- **14 Pre-Wired Network Learning Templates** (`src/data/networkTemplates.ts`) and interactive **Guided Mode (`GUIDED MODE`)** across **8 Categories (`A–H`, 12 tracks)** (`guidedSetupEngine.ts`, `GuidedTaskSelectorModal.tsx`) featuring real topology validation, required-device canvas checklists (**Show Required Devices First**), step-by-step EN/SI instructions, WHY tips, Pause/Resume/Previous/Next/Switch/Restart controls, and pulsing target highlights.
- Upgraded **Network Printer** (`PT-NPRN-800` wired + `wlan0` WiFi discovery, printer queue & paper tray refill controls) and **Firewall / Router Security ACLs** (priority `Move Up`/`Move Down` ordering, inbound/outbound interface filters, masks, and an interactive **ACL Rule Order Tester** backed by `evaluateAcls()`).
- Real **IP Assistant** (IPv4/IPv6 validation, subnet/mask/CIDR calculation, usable IP range, duplicate IP detection, gateway subnet mismatch warnings) and **Cable & Connection Assistant** recommending media & available ports with bilingual WHY explanations.
- Real IPv4 L1/L2/L3 packet forwarding & application engine (`Ping`, `Traceroute`, `DNS`, `DHCP`, `HTTP :80`, `HTTPS :443 TLS`, `FTP Upload/Download`, `SMB File Sharing` with Read/Read-Write permissions, `SMTP/POP3`, `Print`, `ARP`, `STP`, `RIPv2`, `OSPF`, `NAT/PAT`, `ACLs`).
- Dedicated **CCTV Simulation & Learning Lab (`/cctv`)** starting with an explicit **3-Option CCTV Startup Screen** (Sample Project, Blank Project, Saved Projects), 15-device hardware library, 4 system architectures, PoE wattage budget enforcement, HDD SATA format gating, interactive port-picker cabling with compatible-target highlights, **7-Mode Guided CCTV Installation**, and interactive **CCTV Camera Preview Wall (`1 / 4 / 9 / 16`)** with real offline/recording diagnostics.
- Cisco IOS-inspired interactive device CLI (`Router`, `L2 Switch`, `L3 Switch`, `Firewall`, `PC/Server` terminal).
- Real-time & Step-by-Step simulation playback controls with speed adjustment (`simulationSettings`).
- **PrasaTek NetLab Academy**: 10 progressive levels (90 full bilingual lessons in English & Sinhala) with SVG architecture diagrams, quizzes, interactive simulator labs, bookmarks, notes, achievements, and PrasaTek certificates.
- 10-in-1 **Network Engineering Toolbox** (`Subnet`, `VLSM`, `IP Planner`, `Binary/Hex Converter`, `Protocol Reference`, `Bilingual Glossary`, `DHCP Scope`, `MAC Lookup`, `Topology Analyzer`, `Platform Docs`).
- Guest Mode (`localStorage`), Cloud Firestore project storage separating `network` vs `cctv` projects (`projectType`), project sharing (`view` / `edit`), revision history, JSON/SVG/PNG export, JSON import, and verified guest-to-cloud migration with per-project progress and retry support.

### Planned Features (Roadmap)
- Full OSPFv3 / dual-stack IPv6 dynamic routing table exchange across multi-hop WAN topologies.
- BGP multi-AS routing and site-to-site IPsec VPN tunnel visualization.
- Automated Playwright end-to-end browser UI test suite against Firebase Local Emulator Suite.

### Experimental Features
- Live collaborative shared topology editing via Firestore `onSnapshot` subscriptions on `/sharedProjects/{projectId}` (currently available for authenticated collaborators when sharing mode is set to `edit`).

---

## 6. Network Simulator & CCTV Lab Features
- Interactive HTML5/SVG canvas supporting drag-and-drop placement, Fit to Screen, box selection, right-click device/canvas context menu, inline device rename, power toggle, and connection inspection.
- 6 physical/wireless network cable media types: **Copper Straight-Through**, **Copper Crossover**, **Fiber Optic**, **Serial DCE/DTE**, **Console (RS-232)**, and **802.11 Wireless Link**.
- 5 dedicated CCTV cable media types in `/cctv`: **BNC Coaxial**, **Cat6 Ethernet (PoE)**, **Cat6 Ethernet (Data)**, **HDMI / VGA**, and **SATA Storage Link**.
- Live link status indicators, animated packet hops, console simulation event log, and undo/redo history stack (`useWorkspaceHistory`).
- Auto-save drafts in `localStorage` (`prasatek_netlab_autosave_v1_*`) plus debounced cloud sync with accurate **Saving / Saved / Save Failed (Retry)** indicators.

## 7. Device Library
PrasaTek NetLab includes **22 configurable network & end devices** across 3 categories (`src/models/deviceCatalog.ts`) plus **15 dedicated CCTV devices** across 5 categories (`src/models/cctvCatalog.ts`):

| Category | Devices Implemented |
| --- | --- |
| **End Devices (8)** | PC Workstation (`PT-PC-2400`), Laptop (`PT-LAP-1600`), Enterprise Server (`PT-SRV-E500`), Printer (`PT-PRN-310`), Network Printer (`PT-NPRN-800`), IP Phone (`PT-VOIP-7960`), Tablet (`PT-TAB-11`), Smartphone (`PT-PHN-5G`) |
| **Network Devices (10)** | Ethernet Hub (`PT-HUB-8P`), Layer 2 Switch (`PT-SW-2960`), Layer 3 Switch (`PT-SW-3560`), Router (`PT-RTR-2911`), Wireless Router (`PT-WRT-300N`), Access Point (`PT-AP-1240`), Firewall (`PT-ASA-5506`), Broadband Modem (`PT-MOD-DOCSIS`), Network Bridge (`PT-BRG-2P`), Signal Repeater (`PT-RPT-L1`) |
| **Network Infrastructure (4)** | WAN Cloud (`PT-CLD-WAN`), Internet Cloud (`PT-INET-GW`), Generic Network (`PT-GEN-NET`), Custom Device (`PT-CUST-01`) |
| **CCTV Lab (15)** | Analog Bullet/Dome, IP Bullet/Dome, PTZ, Indoor/Outdoor Cameras, DVR, NVR, Hybrid XVR, PoE Switch, Ethernet Switch, CCTV Router, CCTV Monitor, Surveillance HDD |

## 8. Network Configuration Capabilities
- **IPv4 & IPv6 Addressing**: Static IPv4/IPv6 validation, Subnet Mask, Default Gateway subnet verification, DNS Server, live inline Subnet Calculator, DHCP dynamic lease discovery (`DORA` simulation), MAC table & ARP cache inspection.
- **L2 Switching**: 802.1Q VLAN creation (`1`, `10`, `20`, custom), Access & Trunk port modes, allowed VLAN lists, Spanning Tree Protocol loop detection (`stpEngine.ts`).
- **L3 Routing**: Directly connected routes, Static Routes, RIPv2, and OSPF dynamic route computation (`routingEngine.ts`), plus L3 Switch SVIs/routed uplinks.
- **Network Services (`Enterprise Server`)**: DHCP Pools, DNS `A` records, **HTTP (:80) & HTTPS (:443 TLS)** web server, **FTP Upload/Download** file storage, **SMB File Sharing** (`Public` read-write, `IT-ReadOnly` read-only, custom shares), SMTP/POP3 mailbox accounts, and NTP sync.
- **Security & Wireless**: Firewall / Router Standard & Extended ACLs (`in`/`out`, `permit`/`deny`, `ip`/`icmp`/`tcp`/`udp`), NAT/PAT overload, and WPA2-PSK wireless SSID association.

## 9. PrasaTek NetLab Academy
An integrated interactive Academy accessible directly from the top navigation bar and dashboard. Every lesson runs inside the same app and launches **real pre-wired simulator labs** directly into the workspace (`labValidator.ts`), validating student configurations against the actual packet engine rather than dummy checkboxes.

## 10. Sinhala and English Learning Support
- Seamless instant toggling between **English (`EN`)** and **Sinhala (`සිංහල`)** in the Navbar, Profile Modal, or directly inside any Lesson view—**preserving active lessons, quiz progress, bookmarks, and workspace state** without re-fetching or losing unsaved progress.
- Typographic support via `Noto Sans Sinhala`, `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono`.

## 11. Networking Curriculum
10 structured progressive levels containing **90 complete bilingual lessons** (`src/data/curriculum/`):

| Level | Focus Area | Lessons |
| --- | --- | --- |
| **Level 1** | Absolute Beginner & Networking Foundations | 10 lessons |
| **Level 2** | Ethernet, Switching Basics, Cabling & L1/L2 Devices | 6 lessons |
| **Level 3** | IPv4 Addressing, Gateways, ARP, DHCP & DNS | 10 lessons |
| **Level 4** | Binary, Subnetting, VLSM, Wildcard Masks & Summarization | 11 lessons |
| **Level 5** | VLANs, 802.1Q Trunking, Inter-VLAN & Spanning Tree | 10 lessons |
| **Level 6** | Routing Concepts, Static Routes, RIPv2 & OSPF | 10 lessons |
| **Level 7** | Application Services (DHCP, DNS, HTTP, FTP, Email, NTP) | 9 lessons |
| **Level 8** | Wireless Networking, APs, Wireless Routers & WPA2 | 7 lessons |
| **Level 9** | Network Security, Firewalls, ACLs & NAT/PAT | 9 lessons |
| **Level 10** | Enterprise Campus Architecture & Troubleshooting Capstone | 8 lessons |

Every lesson includes all 13 learning elements: Beginner Introduction, Learning Objectives, Complete Sinhala Explanation, Complete English Explanation, Visual SVG Diagram (`LessonDiagram.tsx`), Real-World Example, Technical & Practical Demonstration, Key Terms, Summary, Knowledge Check + Interactive Assessment Quiz, Simulator Lab Launch (where applicable), and Previous / Next Lesson navigation.

## 12. Quiz and Assessment System
Supports **6 question types** in `QuizRunner.tsx`:
- Multiple Choice (`mcq`)
- True / False (`true-false`)
- Fill in the Blank (`fill-blank`)
- IP Addressing Calculation (`ip-addressing`)
- Subnetting / CIDR Calculation (`subnetting`)
- Practical Scenario (`practical`)

Includes randomized question order, instant bilingual answer explanations, percentage scoring, and immutable Cloud Firestore attempt logging (`users/{uid}/quizResults/{resultId}`).

## 13. Learning Progress & Certificates
- Lesson completion tracking, course completion computation, daily study streaks, achievement badges (`first-lesson`, `level-explorer`, `halfway-engineer`, `master-architect`, `course-graduate`), lesson bookmarks, and personal study notes.
- **PrasaTek NetLab Certificates**: Gated strictly on completing all lessons and verified interactive labs in a course level; displays student name, verification code (`PTN-LEVEL*-*`), date, and downloadable SVG format. Explicitly labeled as **PrasaTek NetLab Academy** completion certificates (not Cisco Systems certifications).

---

## 14. Firebase Integration
- **Firebase Project ID**: `netlab-7c157`
- **SDK**: Modular Firebase Web SDK `v13.5.1` (`firebase/app`, `firebase/auth`, `firebase/firestore`).
- **Initialization Safeguards** (`src/services/firebase.ts`):
  - Single-instance app guard (`getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)`).
  - Browser persistence (`browserLocalPersistence`).
  - Firestore initialized with `{ ignoreUndefinedProperties: true }` + recursive `sanitizeForFirestore()` to prevent SDK serialization errors.
  - Per-UID profile synchronization lock (`inFlightProfileSync`) eliminating race conditions between `createUserWithEmailAndPassword` and `onAuthStateChanged`.

## 15. Firestore Database Structure
```text
users/{uid}                             # User profile, role, preferredLanguage, learningProgress
users/{uid}/projects/{projectId}        # Cloud-saved full topology & simulationSettings
users/{uid}/progress/{progressId}       # Academy learning progress checkpoint summary
users/{uid}/quizResults/{resultId}      # Immutable quiz score & attempt records
users/{uid}/certificates/{certId}       # Immutable earned PrasaTek certificates
users/{uid}/bookmarks/{bookmarkId}      # Bookmarked lesson markers
users/{uid}/notes/{noteId}              # Personal lesson notes
sharedProjects/{projectId}              # Collaboratively shared project mirrors
courses/{courseId}                      # Published course overrides (admin-writable only)
lessons/{lessonId}                      # Published lessons collection (if overridden remotely)
quizzes/{quizId}                        # Published quizzes collection (if overridden remotely)
```

## 16. Authentication & Role Routing
- **Guest Mode**: Full simulator and Academy access stored in browser `localStorage`; no registration required.
- **Unified Login Flow**: Administrators, Super Administrators, and Students all sign in through the standard Firebase Authentication flow (`AuthModal.tsx`).
- **Custom Claim Verification (`authService.ts`)**: Upon login, the client force-refreshes the Firebase ID token (`getIdTokenResult(true)`) and inspects server-signed Custom Claims (`admin === true`, `superAdmin === true`). Clients never trust `localStorage` or client-editable Firestore `role` fields for admin privilege decisions:
  - `superAdmin: true` -> Redirects to Super Admin Dashboard (`/admin`)
  - `admin: true` -> Redirects to Admin Dashboard (`/admin`)
  - Default user -> Redirects to Student Dashboard (`/`)

---

## 17. Admin & Super Admin System

### Admin System Overview
PrasaTek NetLab includes a protected administrative console (`/admin/*`) backed by Firebase Auth Custom Claims, hardened Firestore Security Rules (`firestore.rules`), and a trusted Express + Firebase Admin SDK backend (`server.ts`, `src/server/firebaseAdmin.ts`).

### Admin Roles
1. **`STUDENT`**: Standard learner role (`role: 'student'`, no admin claims). Full access to the network simulator, 10-level bilingual Academy, labs, notes, bookmarks, and certificates.
2. **`ADMIN`** (`{ admin: true }`): Manage Academy courses, bilingual lessons, quizzes, student analytics, certificate verification, and student account enable/disable actions. Cannot promote admins, delete users, read audit logs, or alter system settings.
3. **`SUPER ADMIN`** (`{ admin: true, superAdmin: true }`): Full unrestricted platform governance—includes appointing/revoking Admins, permanent user deletion, publishing Student Dashboard announcements, reviewing immutable server audit logs (`/auditLogs`), and configuring runtime system settings (`/system/settings`).

### First Super Admin Setup
Provision your first Super Admin account from a trusted local terminal using an existing Firebase Authentication account (`--email` or `--uid`):

```bash
# 1. Create or confirm your account in Firebase Auth (via the NetLab Sign-Up dialog or Firebase Console)
# 2. Download a Service Account private key from Firebase Console > Project Settings > Service Accounts
#    Save it outside Git as ./serviceAccountKey.json (already ignored by .gitignore)
# 3. Run the idempotent one-time bootstrap CLI:
FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json node scripts/create-super-admin.js --email your-admin@prasatek.com
```

The bootstrap script verifies the Auth account exists, guards against accidental duplicate initial Super Admins via `system/bootstrap`, assigns `{ admin: true, superAdmin: true }`, syncs `/users/{uid}`, and writes an audit event to `/auditLogs`.

### Firebase Admin SDK Setup
`src/server/firebaseAdmin.ts` initializes `firebase-admin` in Node/Express (`server.ts`) using **either**:
- `FIREBASE_SERVICE_ACCOUNT_PATH` (path to local JSON key file), or
- `FIREBASE_SERVICE_ACCOUNT_JSON` (inline JSON string configured in server/deployment secret manager), or
- `GOOGLE_APPLICATION_CREDENTIALS` (GCP Application Default Credentials).

### Service Account Security
- **NEVER commit `serviceAccountKey.json` or `*firebase-adminsdk*.json` to Git** (`.gitignore` excludes them by default).
- **NEVER store Admin SDK credentials in `VITE_*` variables**, `localStorage`, browser bundles, or client source files.
- Keep `FIREBASE_SERVICE_ACCOUNT_JSON` strictly in server-side environment secrets.

### Admin Login Instructions
1. After running `scripts/create-super-admin.js`, open PrasaTek NetLab and click **Sign In** with that email and password (or **Sign Out** and **Sign In** if already logged in so your ID token refreshes).
2. You are automatically routed to `/admin` with full **Super Admin** navigation unlocked (`Overview`, `Users`, `Role Management`, `Courses`, `Lessons`, `Quizzes`, `Student Analytics`, `Certificates`, `Announcements`, `Reports`, `Audit Logs`, `Admin Settings`).

### Custom Claims Architecture
Custom Claims are minted exclusively server-side (`admin.auth().setCustomUserClaims(...)`) via `scripts/create-super-admin.js` or `POST /api/admin/users/:uid/role` (accessible only to verified `superAdmin === true` callers). Both Express middlewares (`verifyAuth` / `requireAdminClaim`) and `firestore.rules` (`isAdmin()`, `isSuperAdmin()`) enforce those claims independently.

### Firestore Security Rules
[`firestore.rules`](firestore.rules) enforces strict role separation:
- `quizKeys/{quizId}`: Readable & writable **only** by `isAdmin()` (students cannot read quiz answer keys).
- `courses/{id}`, `lessons/{id}`, `quizzes/{id}`: Readable when `published == true` or `isAdmin()`; writable only by `isAdmin()`.
- `announcements/{id}` & `system/settings`: Writable only by `isSuperAdmin()`.
- `system/bootstrap`: Readable only by `isSuperAdmin()`; `allow write: if false` for clients.
- `auditLogs/{logId}`: Readable only by `isSuperAdmin()`; `allow write: if false` for clients (written strictly via Admin SDK).
- `users/{uid}`: Owners cannot self-modify `role` or `disabled`; account deletion (`allow delete: if false`) is restricted to the Admin SDK endpoint.

### Admin Management & Protected Routes
- **Routes**: `/admin`, `/admin/users`, `/admin/roles`, `/admin/courses`, `/admin/lessons`, `/admin/quizzes`, `/admin/students`, `/admin/certificates`, `/admin/announcements`, `/admin/reports`, `/admin/audit-logs`, `/admin/settings`.
- **Quiz Grading Protection**: Custom managed quizzes store prompts in `/quizzes` and answer keys in `/quizKeys`, graded exclusively on the server via `POST /api/quiz/grade`.

### Admin Troubleshooting
- **Signed in as Super Admin, but still see Student Dashboard**: Ensure you signed out and back in after running `create-super-admin.js` so Firebase mints a fresh ID token with Custom Claims.
- **Role Management / User Disable shows "Admin SDK Server Credentials Not Mounted"**: Confirm `server.ts` (`npm run dev` / `npm start`) has `FIREBASE_SERVICE_ACCOUNT_PATH` or `FIREBASE_SERVICE_ACCOUNT_JSON` set in server environment variables.
- **`Missing or insufficient permissions` inside `/admin/certificates` or `/admin/announcements`**: Deploy the latest [`firestore.rules`](firestore.rules) to Firebase Console (`netlab-7c157`).

---

## 18. Technology Stack
Verified directly from `package.json`:
- **Frontend**: React `19.0.1`, React DOM `19.0.1`
- **Language**: TypeScript `7.0.2`
- **Bundler / Dev Server**: Vite `8.3.0`, `@vitejs/plugin-react` `6.1.1`
- **Backend / Admin API**: Express `4.21.2`, Firebase Admin SDK `14.7.0`
- **Styling**: Tailwind CSS `4.3.3`, `@tailwindcss/vite` `4.3.3`, Autoprefixer `10.4.21`
- **Icons**: Lucide React `0.546.0`
- **Client Cloud SDK**: Firebase Web SDK `13.5.1` (Auth + Cloud Firestore)
- **Utilities / Tooling**: `tsx` `4.21.0`, `esbuild` `0.25.0`, `dotenv` `17.2.3`

## 19. Project Architecture
- **Presentation Layer (`src/components/`)**: Modular workspace canvas, sidebars, configuration modals, dashboard, auth/profile modals, Academy pages, and `src/components/admin/` (`AdminDashboard.tsx`, `AdminContentManager.tsx`).
- **Simulation & Validation Engine (`src/engine/`)**: Pure deterministic TypeScript engines (`simulationEngine.ts`, `routingEngine.ts`, `stpEngine.ts`, `iosCliEngine.ts`, `ipUtils.ts`, `topologyAnalyzer.ts`, `labValidator.ts`).
- **Server & Admin API (`server.ts`, `src/server/`)**: Express API verifying Firebase ID tokens & Custom Claims (`admin`, `superAdmin`), managing Auth accounts, grading `/quizKeys`, and recording immutable `/auditLogs`.
- **Cloud & Local Persistence Layer (`src/services/`)**: Singleton Firebase client, Custom Claim auth/profile service, serialized cloud/local project storage with verified guest migration, Academy persistence, and Admin CRUD service.
- **Bilingual Curriculum (`src/data/curriculum/`)**: 10 typed TypeScript level modules merged dynamically with Firestore course/lesson overrides.

---

## 20. Installation Instructions
Prerequisites: **Node.js >= 20** and **npm >= 10**.

```bash
# 1. Clone the repository
git clone https://github.com/<your-org>/prasatek-netlab.git
cd prasatek-netlab

# 2. Install dependencies
npm install
```

## 21. Local Development Instructions
```bash
# Start integrated Express + Vite dev server on http://localhost:3000
npm run dev

# Run TypeScript type check
npm run lint

# Run automated simulation, curriculum, RBAC & server checks
npx tsx scripts/verifyApp.ts
```

## 22. Environment Configuration
Copy `.env.example` to `.env.local` if deploying with custom Firebase overrides or mounting server Admin SDK credentials:

```bash
cp .env.example .env.local
```

See [`.env.example`](.env.example) for client `VITE_FIREBASE_*` keys and optional server-only `FIREBASE_SERVICE_ACCOUNT_PATH` / `FIREBASE_SERVICE_ACCOUNT_JSON`.

> **Important Security Note**: Firebase Web SDK parameters (`apiKey`, `projectId`, `appId`, etc.) are public client configuration required by browser SDKs. Never place Firebase Admin service account JSON files or private keys in `VITE_*` variables, Git commits, or `README.md`.

## 23. Firebase & Security Rules Setup
1. Open [Firebase Console](https://console.firebase.google.com/) and select **`netlab-7c157`**.
2. Enable **Authentication > Sign-in method > Email/Password** and add `localhost` + your production domain under **Authorized domains**.
3. Publish [`firestore.rules`](firestore.rules) via **Firestore Database > Rules** or CLI (`firebase deploy --only firestore:rules`).

## 24. Production Build
```bash
npm run build
# Static frontend outputs to dist/; full-stack Express server starts via:
npm start
```

## 25. Vercel Deployment
[`vercel.json`](vercel.json) routes `/api/*` requests to the Vercel Node Serverless handler ([`api/index.ts`](api/index.ts)), which imports a pre-bundled ESM server module generated during `npm run build` (`scripts/buildApiBundle.mjs` -> `api/_apiAppBundle.mjs`, included explicitly via `functions["api/index.ts"].includeFiles`), preventing `ERR_MODULE_NOT_FOUND` on Vercel Node serverless runtimes while rewriting non-API SPA routes (`/((?!api/).*)`) to `/index.html`.

1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Configure **Project Settings > Environment Variables**:
   - **Required for Server Admin SDK**: `FIREBASE_SERVICE_ACCOUNT_JSON` (paste the Service Account JSON for `netlab-7c157`; **never** prefix with `VITE_*`).
   - **Optional Client Overrides**: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
3. Publish [`firestore.rules`](firestore.rules) in **Firebase Console > Firestore Database > Rules** for project `netlab-7c157`.
4. Add your deployed Vercel hostname to **Firebase Console > Authentication > Settings > Authorized domains**.

---

## 27. Project Folder Structure
```text
.
├── .env.example
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vercel.json
├── vite.config.ts
├── api/
│   ├── _apiAppBundle.mjs     # Generated ESM Express bundle for Vercel Serverless
│   └── index.ts
├── public/
│   └── assets/aistudio/logo_fafb7d08.png
├── scripts/
│   ├── buildApiBundle.mjs
│   ├── create-super-admin.js
│   └── verifyApp.ts
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── components/
    │   ├── AuthModal.tsx
    │   ├── Dashboard.tsx
    │   ├── DeviceIcon.tsx
    │   ├── Navbar.tsx
    │   ├── ProfileModal.tsx
    │   ├── Workspace.tsx
    │   ├── academy/          # AcademyHome, LessonView, LessonDiagram, QuizRunner, CertificateModal
    │   ├── admin/            # AdminDashboard, AdminContentManager
    │   ├── cctv/             # CctvStartupScreen, CctvLabWorkspace, CctvCanvas, CctvPreviewWall
    │   ├── modals/           # DeviceConfigModal, GuidedTaskSelectorModal, NetworkToolsModal, ShareProjectModal
    │   └── workspace/        # TopologyCanvas, GuidedSetupPanel, DeviceLibrarySidebar, PropertiesSidebar, ConsoleBottomPanel
    ├── data/curriculum/      # lessonBuilder.ts + level1.ts .. level10.ts + index.ts
    ├── engine/               # ipUtils, ipAssistant, cableAssistant, guidedSetupEngine, routingEngine, stpEngine, simulationEngine, cctvEngine, iosCliEngine, labValidator, topologyAnalyzer
    ├── i18n/                 # translations.ts (EN + SI)
    ├── models/               # deviceCatalog.ts, deviceFactory.ts, cctvCatalog.ts, starterTopologies.ts
    ├── server/               # apiApp.ts, firebaseAdmin.ts
    ├── services/             # firebase.ts, authService.ts, projectService.ts, academyService.ts, adminService.ts
    ├── types/                # network.ts, academy.ts, admin.ts, cctv.ts
    └── workspace/            # useWorkspaceHistory.ts
```

## 28. Security Considerations
- **No Plaintext Credentials**: Passwords are never saved to Firestore (`noSensitiveCredentialFields()` enforced in `firestore.rules`).
- **Admin Privilege Protection**: Self-created user documents are strictly locked to `role == 'student'`, and role changes by owners are blocked (`data.role == prev.role`). Admin privileges rely solely on server-signed Firebase Custom Claims (`request.auth.token.admin == true`).
- **API Key Restrictions**: Restrict your Firebase Web API key in Google Cloud Console by HTTP referrers (`localhost:*`, your Vercel domain) and authorized Firebase APIs only.

## 29. Troubleshooting
- **Error: `Permission denied ... Verify you are signed in as the resource owner and that the updated firestore.rules are published`**:
  - Ensure [`firestore.rules`](firestore.rules) has been published in Firebase Console for `netlab-7c157`. Older rules missing `/sharedProjects`, `/users/{uid}/certificates`, or `published == true` handling will fail.
  - Check that your Firebase Authentication token is active (try signing out and back in if a custom claim was just granted).
- **Error: `auth/unauthorized-domain` on Vercel**:
  - Add your Vercel preview/production domain inside **Firebase Console > Authentication > Settings > Authorized domains**.
- **Guest Projects Not Appearing After Login**:
  - Guest projects reside in `localStorage` under `prasatek_netlab_guest_projects_v1`. Use the **Transfer All to Cloud** banner on the Dashboard; local copies remain untouched until Firestore confirms upload success.

## 30. Future Roadmap
1. IPv6 Dual-Stack Addressing & OSPFv3 simulation support.
2. Live Multi-User Cursor Presence & Conflict Resolution in Shared Topologies.
3. Custom Lab Authoring Builder inside the Admin Console.
4. Automated E2E UI verification with Firebase Local Emulator Suite in CI.

## 31. Contribution Guidelines
Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening issues or pull requests.

## 32. License Information
Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for complete terms.

## 33. Developer Information
- **Developed By**: **PrasaTek System Solutions**
- **Platform**: PrasaTek NetLab
- **Contact**: `punsaraprasanna@gmail.com`
