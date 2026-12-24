<div align="center">
  <img src="public/assets/aistudio/logo_fafb7d08.png" alt="PrasaTek NetLab Official Logo" width="96" />

  # PrasaTek NetLab

  **Advanced Online Network & CCTV Simulator, Live Troubleshooter & Bilingual Learning Platform**

  *Developed by **PrasaTek System Solutions***

  [![Website](https://img.shields.io/badge/Website-netlab.prasatek.lk-0EA5E9)](https://netlab.prasatek.lk)
  [![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
  [![Firebase](https://img.shields.io/badge/Firebase-13.5-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
  [![License](https://img.shields.io/badge/License-Proprietary_All_Rights_Reserved-DC2626)](LICENSE)
</div>

---

## 1. Project Title
**PrasaTek NetLab** — Browser-Based Network & CCTV Simulation Workspace, Universal Live Guided Assistant, Troubleshooting Engine & Bilingual Networking Academy.

## 2. PrasaTek Branding
- **Product Name**: PrasaTek NetLab
- **Developer / Organization**: PrasaTek System Solutions
- **Production Website**: [https://netlab.prasatek.lk](https://netlab.prasatek.lk)
- **Repository**: [https://github.com/PRASA8591/Netlab](https://github.com/PRASA8591/Netlab)
- **Firebase Project ID**: `netlab-7c157`
- **Hosting**: Vercel (Static SPA + Node Serverless `/api/*`)
- **Official Logo**: `public/assets/aistudio/logo_fafb7d08.png`
- **Themes**: WCAG-AA-aware Dark & Light engineering themes (`src/index.css`)

## 3. Project Description
**PrasaTek NetLab** transforms networking and CCTV education into an interactive, browser-based lab environment comparable in workflow to Packet Tracer. Students, technicians, and instructors can design multi-layer IP networks and analog/IP/PoE/hybrid CCTV topologies, build multi-floor offices inside an **Integrated Virtual IT World**, follow **440 live-validated guided installation tasks** (212 Network + 228 CCTV), run **live multi-layer troubleshooting audits**, generate **equipment checklists and diagnostic reports**, execute Cisco IOS-inspired CLI commands, study a **15-Course, 139-Lesson bilingual Academy** (10 original levels + 3 advanced networking + 2 CCTV courses) in **English and Sinhala (`සිංහල`)**, and earn verified **PrasaTek NetLab Academy** completion certificates—with zero desktop software installation.

## 4. Project Overview
The platform runs in modern browsers as a React 19 + TypeScript Single-Page Application backed by **Firebase Authentication**, **Cloud Firestore** (`netlab-7c157`), and an **Express + Firebase Admin SDK** server API (`/api/*`). Immediate exploration is available in **Guest Mode** (`localStorage` persistence + JSON/SVG/PNG export & import), while signed-in users synchronize network and CCTV projects, Academy progress, quiz attempts, notes, bookmarks, and certificates across devices.

---

## 5. Main Features

### Implemented Features (Verified in Codebase)
- **Interactive Network Simulator** (`/` / `/simulator`) with drag-and-drop canvas, zoom, pan, fit-to-screen, grid snap, multi-selection, right-click context menu, inline rename, duplicate, copy/paste, undo/redo (`useWorkspaceHistory`), and device grouping.
- **212 Live-Validated Network Guided Tasks (`A–H`)** across `Beginner`, `Intermediate`, `Advanced`, and `Professional` tiers (`guidedSetupEngine.ts`, `networkTasksExtra.ts`, `networkTasksPro.ts`), with real topology validation, required-device canvas checklists, non-destructive placement guidance, EN/SI instructions, and per-project progress save & resume.
- **14 Pre-Wired Network Learning Templates** (`src/data/networkTemplates.ts`).
- **Live 11-Layer Network Troubleshooting Engine** (`src/engine/networkTroubleshooter.ts`) plus an **8-step device-pair Fix Guide** evaluating power, links, IPv4/mask syntax, duplicates, subnets, gateways, VLANs, STP, ACLs, **PoE overloads**, and end-to-end ping.
- **Dynamic Switch Port Configuration & Advanced PoE** (`src/engine/switchPortEngine.ts`, `SwitchPortManagerPanel.tsx`, `CctvSwitchPortPanel.tsx`): Both Network (`switch-l2`, `switch-l3`) and CCTV (`poe-switch`, `ethernet-switch`) switches support **`8`, `12`, `16`, `24`, `32`, `48`, and custom (`4–48`) ports**, non-destructive connection preservation with affected-link confirmation, interactive 2-row chassis faceplate, per-port Admin/VLAN/Speed/Duplex/Port-Security/PoE controls, IEEE 802.3af/at/bt power estimates, available wattage, and overload warnings.
- **Pro Network Engineering Suite** (`ProNetworkSuiteModal.tsx`, `advancedNetworkEngine.ts`, `securityAuditEngine.ts`): **Auto Network Designer** (5 one-click architectures), live **Network Health & Bandwidth Monitor**, **Network Discovery**, **MAC/ARP/Routing Table Viewers**, **Wi-Fi Coverage RSSI Analyzer**, **Security Audit & Misconfiguration Detector**, **TCP Port Checker**, **Cable Length & PoE Drop Calculator**, **Rack Layout Designer (U1–U42)**, **Cable Label CSV Generator**, and **Bill of Materials (BOM) & Cost Estimator**.
- **Pro CCTV Engineering Suite** (`ProCctvToolsModal.tsx`, `proToolsEngine.ts`): Live **Storage / Recording Duration / Bandwidth Calculator** (H.264/H.265, RAID 1/5, motion %), **Interactive Camera FOV Cone Visualizer**, **Cable/PoE Drop**, **Rack & Labels CSV**, and **CCTV BOM & Cost Estimator**, plus per-camera **Codec, Bitrate & Group** configuration.
- **Database Server Simulation & Server Monitoring** (`DeviceConfigModal.tsx`): PostgreSQL/MySQL/MongoDB simulated status, CPU/memory/active-service metrics, and Server Event Logs viewer.
- **Dedicated CCTV Simulation & Learning Lab (`/cctv`)** with a 3-option startup screen (Sample, Blank, Saved), **15 CCTV hardware devices**, 4 system architectures (`analog`, `ip`, `direct-poe`, `hybrid`), PoE wattage budget enforcement, HDD SATA format gating, and port-compatibility cabling checks.
- **228 Live-Validated CCTV Guided Tasks (`A–I`)** across `Beginner`, `Intermediate`, `Advanced`, and `Professional` tiers (`cctvGuidedCatalog.ts`, `cctvGuidedPro.ts`) with real simulator state validation and per-project progress save & resume.
- **Live 6-Point CCTV Troubleshooting Engine** (`src/engine/cctvTroubleshooter.ts`) auditing system-wide PoE, HDD, monitor, and router alerts plus per-camera pipelines (Physical, Power/PoE, IP/Subnet, Reachability, DVR/NVR Registration, Storage/Recording).
- **CCTV Live Video Preview Wall** (`1 / 4 / 9 / 16` grid) with **Fullscreen toggle**, **Diagnostic Overlay toggle** (IP, PWR, REC on each camera tile), and explicit **`Simulated CCTV Feed · Not Real Camera Video`** labelling.
- **Equipment & Shopping Checklist** (`src/engine/equipmentChecklist.ts`, `EquipmentChecklistModal.tsx`) calculating hardware lists, cable length guidance (`≤100m` Cat6, RG59/RG6 coaxial), and live **PoE wattage headroom (`+25%`)**.
- **Installation & Diagnostic Reports** (`DiagnosticReportModal.tsx`) exportable as **Markdown (`.md`)**, **JSON (`.json`)**, and **Print / Save as PDF** (`window.print()`).
- **Real Packet Forwarding & Services Engine**: `Ping`, `Traceroute`, `DNS`, `DHCP`, `HTTP :80`, `HTTPS :443 TLS`, `FTP Upload/Download`, `SMB File Sharing` (Read / Read-Write permissions), `SMTP/POP3`, `Network Print Queue`, `ARP`, `STP`, `RIPv2`, `OSPF`, `NAT/PAT`, and priority-ordered **Firewall / Router ACLs**.
- **IP & Cable Assistants**: IPv4/IPv6 syntax validation, CIDR/subnet/usable range, duplicate IP detection, gateway subnet mismatch warnings, and cable/port recommendation with bilingual WHY explanations.
- **Cisco IOS-Inspired CLI**: Interactive command consoles for Router, L2 Switch, L3 Switch, Firewall, and PC/Server hosts.
- **PrasaTek NetLab Academy**: **15 courses** (original 10 networking levels / 90 lessons + 3 advanced networking + 2 CCTV courses) totaling **139 complete bilingual lessons** (EN/SI), SVG diagrams, 6-type quiz runner, real simulator labs, bookmarks, notes, streaks, achievements, and SVG completion certificates.
- **10-in-1 Network Engineering Toolbox**: Subnet Calculator, VLSM Planner, IP Planner, Binary/Hex Converter, Protocol Reference, Bilingual Glossary, DHCP Scope Calculator, MAC Lookup, Topology Analyzer, and Platform Docs.
- **Admin & Super Admin Console (`/admin/*`)**: Custom Claim RBAC, course/lesson/quiz management, student analytics, certificate verification, announcements, immutable audit logs, server-side quiz grading, and 5-state Admin SDK health diagnostics (`/api/admin/health`).
- **Integrated Virtual IT World & Virtual IT Office Builder (`/office`)**: Educational multi-floor, department-based building & IT infrastructure designer allowing users to **start completely blank from scratch** (**Start Blank**) or load an optional **4F Template**. Features:
  - Unlimited floors (with `widthMeters` / `heightMeters` dimensions, rename, reorder, duplicate, delete with confirmation) and independent departments per floor (move across floors, duplicate, own VLAN/subnet/gateway/rooms).
  - 2D interactive floor plan designer with **20px grid & Snap-to-Grid**, **room-wise focus filter** (`All Rooms / Room: <name>` dimming non-focused rooms & devices), room creation/resize handle/delete confirmation, visual doors & windows (horizontal & vertical wall openings), drag-and-drop placement from a categorized **Network Device Library** (`end-user`, `network`, `server`, `infra`) and **CCTV Equipment Library** (`cameras`, `recording`, `cctv-net`, `cctv-other` — clearly labeled `SIMULATED`), camera rotation & FOV coverage cones.
  - **Embedded Live IT World Labs** running directly on the active building's live `networkTopology` & `cctvTopology` with Undo/Redo & Firestore persistence: **Virtual Windows PC** (CMD, Network, Browser, Explorer, Printer, Sharing), **Traffic Monitor**, **AI Network Engineer**, **CCTV Control Room**, and **IT Tools Center** — launched from the top tab bar or the **5-card Overview suite grid**.
  - **Two-Responsibility Virtual Office Builder & Combined Integrated Simulator** (Virtual Office Builder only — standalone Network & CCTV Simulators remain untouched):
    - **A. Virtual Office Builder**: Create buildings, floors, departments, room layouts/walls, and **structural office connections** (`structuralLinks`: Department ↔ Department, Floor ↔ Floor, Department/Floor ↔ Server Room) visible in **Global Office View**, **Floor Overview**, and **Connections Manager**. Structural links organize the building only and **never** create automatic device-to-device connectivity.
    - **B. ONE Combined Integrated Simulator** (launched via the single **`OPEN INTEGRATED SIMULATOR`** action): Place, configure, cable, and test **ALL Network and CCTV devices together** on the shared physical floor plan using a collapsible **10-category Unified Device Panel** (Computers, Servers, Network Devices, Switches, Routers & Firewalls, Wireless Devices, Printers, CCTV Cameras, NVR / DVR, PoE Devices), cross-department/cross-floor/cross-system bridge links (e.g., Security PoE Switch ↔ IT Network Switch ↔ IT NVR), **Global Device Inventory** (single source of truth with jump-to-location), and **real graph-reachability NVR Camera Discovery** (BFS path traversal across `networkTopology`, `cctvTopology`, and persistent `crossSystemLinks`, persisted separately from `structuralLinks` in Firestore `users/{uid}/officeProjects/{projectId}`).
  - Optional **Central Server Room** and multiple network/CCTV architectures (`centralized`, `distributed`, `hybrid`, `independent` / `floor-nvr` / `department-nvr`).
  - Exact source/destination **free-port cabling picker**, cross-floor backbone/uplink support, real `simulatePing()` connectivity test directly inside Topology view, device-specific inspector (with quick links to **Challenges**, **Career Mode**, and **Achievements**), live building/floor/department validation, PoE budget summary, 10 printable PDF report types, Undo/Redo, and JSON export/import. All standalone IT World routes remain preserved.
- **71-Section Application-Wide Bilingual User Guide (`/guide`)**: Publicly accessible (no login required, **zero admin-only sections or credentials**) from the top Navbar **"How to Use" / "භාවිතා කරන ආකාරය"** button and inside the Office Builder toolbar. Combines **31 application-wide guide sections** covering all 7 user-facing platform modules (`Dashboard`, `Network Simulator`, `CCTV Lab`, `IT World & Integrated Virtual Office`, `Academy`, `Tools Center & 10-in-1 Toolbox`, `Account / Email OTP / Profile / Errors`) plus the **40-section Virtual IT Office Builder deep-dive**. Includes live global search, 8 module tabs, Table of Contents, 8 inline SVG diagrams, expandable `Controls` / `Tips` / `Common Mistakes` accordions, `Open <Module>` quick-jump links, Prev/Next navigation, and Back-to-Top in **English & natural Sinhala (`සිංහල`)**.
- **SEO, PWA, Browser Config & Custom Error Pages**: Complete website root suite in `public/` (`robots.txt`, `sitemap.xml`, `manifest.json`, `site.webmanifest`, `browserconfig.xml`, `humans.txt`, `changelog.md`, `404.html`, `500.html`, `sw.js`), full brand-derived favicon/icon suite (`favicon.ico`, `favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `mstile-150x150.png`), Open Graph & Twitter/X preview metadata targeting `https://netlab.prasatek.lk/og-image.png`, Schema.org JSON-LD, route-aware metadata updates (`src/utils/seoMeta.ts`), in-app `PWAInstallButton` with iOS Safari guidance, React `ErrorBoundary` + in-app `ErrorPage` for 404/500 states, safe `/api/*` & production Node 500 handlers, and Vercel MIME/cache/security headers (`vercel.json`).
- **Persistence & Sharing**: Guest Mode (`localStorage`), Cloud Firestore separation of `network` vs `cctv` projects (`projectType`), cloud-synced `officeProjects`, shared projects (`view` / `edit`), revision history, JSON/SVG/PNG export, JSON import, and verified guest-to-cloud migration.

### Planned Features (Roadmap)
- Dual-stack IPv6 dynamic routing table exchange (OSPFv3) across multi-hop WAN topologies.
- BGP multi-AS routing and site-to-site IPsec VPN tunnel visualization.
- Automated Playwright end-to-end browser UI test suite against Firebase Local Emulator Suite.

### Experimental Features
- Live collaborative topology sync via Firestore `onSnapshot` subscriptions on `/sharedProjects/{projectId}` when sharing mode is set to `edit`.

---

## 6. Network Simulator & CCTV Lab Features
- **Network Canvas**: HTML5/SVG workspace supporting drag-and-drop placement, Fit to Screen, multi-select box, right-click context menu, inline rename, power toggle, live link-state LEDs, animated packet hops, console event log, and undo/redo history.
- **6 Network Cable Types**: Copper Straight-Through, Copper Crossover, Fiber Optic, Serial DCE/DTE, Console (RS-232), and 802.11 Wireless Link.
- **5 CCTV Cable Types**: BNC Coaxial, Cat6 Ethernet (PoE), Cat6 Ethernet (Data), HDMI / VGA, and SATA Storage Link.
- **Universal Live Guided Assistant**: Non-destructive live validation in both simulators (never deletes or replaces existing user canvas devices), supporting Pause / Resume / Back / Next / Skip / Restart / Exit and live `done / remaining (%)` progress badges saved per project in `localStorage` (`prasatek_netlab_guided_net_${projectId}` and `prasatek_netlab_guided_cctv_${projectId}`).
- **Auto-Save & Sync**: Local drafts (`prasatek_netlab_autosave_v1_*`) plus debounced Firestore sync with accurate **Saving / Saved / Save Failed (Retry)** indicators.

## 7. Device Library
PrasaTek NetLab includes **22 configurable network & end devices** (`src/models/deviceCatalog.ts`) and **15 dedicated CCTV devices** (`src/models/cctvCatalog.ts`):

| Category | Devices Implemented |
| --- | --- |
| **End Devices (8)** | PC Workstation (`PT-PC-2400`), Laptop (`PT-LAP-1600`), Enterprise Server (`PT-SRV-E500`), Printer (`PT-PRN-310`), Network Printer (`PT-NPRN-800`), IP Phone (`PT-VOIP-7960`), Tablet (`PT-TAB-11`), Smartphone (`PT-PHN-5G`) |
| **Network Devices (10)** | Ethernet Hub (`PT-HUB-8P`), Layer 2 Switch (`PT-SW-2960`), Layer 3 Switch (`PT-SW-3560`), Router (`PT-RTR-2911`), Wireless Router (`PT-WRT-300N`), Access Point (`PT-AP-1240`), Firewall (`PT-ASA-5506`), Broadband Modem (`PT-MOD-DOCSIS`), Network Bridge (`PT-BRG-2P`), Signal Repeater (`PT-RPT-L1`) |
| **Network Infrastructure (4)** | WAN Cloud (`PT-CLD-WAN`), Internet Cloud (`PT-INET-GW`), Generic Network (`PT-GEN-NET`), Custom Device (`PT-CUST-01`) |
| **CCTV Lab (15)** | Analog Bullet/Dome, IP Bullet/Dome, PTZ, Indoor/Outdoor Cameras, DVR, NVR, Hybrid XVR, PoE Switch, Ethernet Switch, CCTV Router, CCTV Monitor, Surveillance HDD |

## 8. Guided Installation Task Libraries (440 Total Tasks)

### Network Simulator Guided Library — **212 Distinct Tasks (`A–H`)**
Sources: `src/engine/guidedSetupEngine.ts`, `src/engine/guidedTasks/networkTasksExtra.ts`, `src/engine/guidedTasks/networkTasksPro.ts`.

| Category | Focus | Tasks |
| --- | --- | --- |
| **A** | Basic LAN & Switching Fundamentals | 28 |
| **B** | Printers & Peripheral Sharing | 24 |
| **C** | File Sharing & Storage Services (SMB / FTP) | 24 |
| **D** | Core Network Services (DHCP, DNS, HTTP/HTTPS, Email, NTP) | 26 |
| **E** | Security, Firewalls & ACLs | 25 |
| **F** | Wireless & Mobile Networking | 27 |
| **G** | Routing, VLANs & Multi-Subnet Enterprise Design | 30 |
| **H** | Live Diagnostics & Troubleshooting Labs | 28 |
| **Total** | **`Beginner` · `Intermediate` · `Advanced` · `Professional`** | **212** |

### CCTV Lab Guided Library — **228 Distinct Tasks (`A–I`)**
Sources: `src/data/cctvGuidedCatalog.ts`, `src/data/cctvGuidedPro.ts`.

| Category | Focus | Tasks |
| --- | --- | --- |
| **A** | Analog DVR Systems | 25 |
| **B** | IP Camera & NVR Systems | 25 |
| **C** | PoE Switch & Power Budget Design | 25 |
| **D** | Hybrid XVR Systems | 25 |
| **E** | Residential & Small Shop Layouts | 25 |
| **F** | Office & Commercial Surveillance | 25 |
| **G** | Multi-Building, PTZ & Remote Viewing | 29 |
| **H** | Storage, RAID & Retention Planning | 25 |
| **I** | CCTV Diagnostics & Troubleshooting Labs | 24 |
| **Total** | **`Beginner` · `Intermediate` · `Advanced` · `Professional`** | **228** |

## 9. Live Troubleshooting, Equipment Checklist & Diagnostic Reports
- **Network Troubleshooter (`TroubleshootModal`, `mode="network"`)**:
  - 10-layer live topology audit covering device power, physical cabling, interface state, IPv4/mask syntax, duplicate IP conflicts, subnet alignment, default gateways, VLAN/trunk checks, STP warnings, and ACL blocks.
  - 8-step interactive **device-pair Fix Guide** running real `evaluateAcls()` and `simulatePing()` between any two hosts, with direct **Inspect Device** jump and **Re-Run Diagnosis**.
- **CCTV Troubleshooter (`TroubleshootModal`, `mode="cctv"`)**:
  - System alerts for PoE overload, unformatted/missing HDD, monitor video cabling, and remote-viewing router links.
  - 6-point per-camera pipeline cards: **Physical**, **Power/PoE**, **IP/Subnet**, **Reachability**, **DVR/NVR Registration**, and **Storage/Recording**.
  - Explicit notice confirming all diagnostics run on **simulated hardware state** (not physical field cameras).
- **Equipment & Shopping Checklist (`EquipmentChecklistModal`)**:
  - Auto-generates required device quantities, cable type recommendations, distance guidance (`≤100m` Cat6 Ethernet, RG59/RG6 coaxial), and **PoE switch wattage headroom (`≥125%` / `+25%` safety margin)**.
- **Diagnostic & Installation Report (`DiagnosticReportModal`)**:
  - Exports structured **Markdown (`.md`)**, **JSON (`.json`)**, and **Print / Save as PDF** (`window.print()`) covering project metadata, active guided progress, hardware inventory, connections, and live troubleshooting findings.

## 10. CCTV Live Video Preview Wall
Accessible from the CCTV Lab toolbar (`CctvPreviewModal.tsx`). Supports **1 / 4 / 9 / 16** split grid layouts, **Fullscreen toggle**, **Diagnostic Overlay toggle** displaying live IP, Power/PoE (`PWR`), and Recording (`REC`) state directly on each camera tile, and a prominent **`Simulated CCTV Feed · Not Real Camera Video`** badge so simulated visuals are never misrepresented as real RTSP/ONVIF camera streams.

## 11. Network Configuration Capabilities
- **IPv4 & IPv6 Addressing**: Static IPv4/IPv6 validation, Subnet Mask, Default Gateway subnet check, DNS Server, inline Subnet Calculator, DHCP `DORA` simulation, MAC & ARP inspection.
- **L2 Switching**: 802.1Q VLAN creation, Access & Trunk port modes, allowed VLAN lists, Spanning Tree loop detection (`stpEngine.ts`).
- **L3 Routing**: Connected routes, Static Routes, RIPv2, OSPF dynamic route computation (`routingEngine.ts`), and L3 Switch SVIs/routed uplinks.
- **Server Services (`PT-SRV-E500`)**: DHCP Pools, DNS `A` records, **HTTP (:80) & HTTPS (:443 TLS)**, **FTP Upload/Download**, **SMB File Sharing** (`Public` RW, `IT-ReadOnly` RO, custom shares), SMTP/POP3 mailboxes, and NTP.
- **Security & Wireless**: Firewall / Router Standard & Extended ACLs with rule priority ordering and ACL Rule Order Tester, NAT/PAT overload, and WPA2-PSK wireless association.

## 12. PrasaTek NetLab Academy & Bilingual Support
- Integrated Academy launching **real pre-wired simulator labs** validated directly by `labValidator.ts`.
- Instant **English (`EN`)** / **Sinhala (`සිංහල`)** switching across Navbar, Guided Assistants, Troubleshooters, Profile, and Lessons **without losing active quiz, lesson, or canvas state**.
- Typography: `Noto Sans Sinhala`, `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono`.

## 13. Academy Curriculum (15 Courses · 139 Lessons)
In addition to the original 10 Networking levels (90 lessons), the Academy includes 3 advanced Networking courses (`level-11`–`level-13`) and 2 dedicated CCTV courses (`cctv-1`–`cctv-2`), totaling **15 courses / 139 bilingual lessons**.

| Level / Course | Focus Area | Lessons |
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
| **Expanded (5 Courses)** | Advanced Networking (`level-11`–`level-13`) & CCTV (`cctv-1`–`cctv-2`) | 49 lessons |

## 14. Quiz, Progress & Certificates
- **6 Quiz Question Types** (`QuizRunner.tsx`): `mcq`, `true-false`, `fill-blank`, `ip-addressing`, `subnetting`, and `practical`, with bilingual explanations and immutable Firestore attempt logging (`users/{uid}/quizResults/{resultId}`).
- **Custom Managed Quizzes**: Answer keys stored separately in `/quizKeys` and graded server-side via `POST /api/quiz/grade`.
- **Progress & Badges**: Lesson/course completion tracking, streaks, achievements, bookmarks, and personal study notes.
- **PrasaTek NetLab Certificates**: Gated on completing all lessons and verified labs in a level, displaying verification code (`PTN-LEVEL*-*`) and downloadable SVG export (clearly branded as **PrasaTek NetLab Academy**, not Cisco Systems).

---

## 15. Firebase Integration
- **Project ID**: `netlab-7c157`
- **Client SDK**: Modular Firebase Web SDK `v13.5.1` (`src/services/firebase.ts`).
- **Safeguards**: Single-instance init guard, `browserLocalPersistence`, `{ ignoreUndefinedProperties: true }`, recursive `sanitizeForFirestore()`, and per-UID `inFlightProfileSync` locking.

## 16. Firestore Database Structure
```text
users/{uid}                             # Profile, role, preferredLanguage, learningProgress
users/{uid}/projects/{projectId}        # Cloud-saved topology (network | cctv) & simulationSettings
users/{uid}/officeProjects/{projectId}  # Multi-floor Virtual IT Office Builder projects
users/{uid}/progress/{progressId}       # Academy progress checkpoint
users/{uid}/quizResults/{resultId}      # Immutable quiz score & attempt records
users/{uid}/certificates/{certId}       # Immutable earned PrasaTek certificates
users/{uid}/bookmarks/{bookmarkId}      # Bookmarked lesson markers
users/{uid}/notes/{noteId}              # Personal lesson notes
sharedProjects/{projectId}              # Collaboratively shared project mirrors
courses/{courseId}                      # Admin-managed course overrides
lessons/{lessonId}                      # Admin-managed lesson overrides
quizzes/{quizId}                        # Admin-managed quiz prompts
quizKeys/{quizId}                       # Server/admin-only answer keys
announcements/{announcementId}          # Super Admin announcements
auditLogs/{logId}                       # Immutable server-written Admin audit trail
system/bootstrap                        # One-time Super Admin bootstrap lock
system/settings                         # Super Admin runtime settings
```

## 17. Authentication & Role Routing
- **Guest Mode**: Full local simulator, Guided Assistants, Troubleshooters, and Academy access with no account required.
- **Unified Login**: Students, Admins, and Super Admins use the standard Firebase Authentication modal (`AuthModal.tsx`).
- **Custom Claim Verification (`authService.ts`)**: Forces `getIdTokenResult(true)` and trusts **only** server-signed Custom Claims (`admin === true`, `superAdmin === true`)—never `localStorage` or user-editable profile fields.

## 18. Admin & Super Admin System
- **Roles**: `STUDENT` (standard learner), `ADMIN` (`{ admin: true }`: courses, lessons, quizzes, student analytics, certificates, student enable/disable), and `SUPER ADMIN` (`{ admin: true, superAdmin: true }`: role promotion/revocation, account deletion, announcements, audit logs, system settings).
- **Protected Routes**: `/admin`, `/admin/users`, `/admin/roles`, `/admin/courses`, `/admin/lessons`, `/admin/quizzes`, `/admin/students`, `/admin/certificates`, `/admin/announcements`, `/admin/reports`, `/admin/audit-logs`, `/admin/settings`.
- **Health Endpoints**:
  - `GET /api/health` — General API & Admin SDK initialization diagnostics.
  - `GET /api/admin/health` — Safe 5-state probe for Admin SDK initialization, Auth verification, and Firestore reachability with **zero secret, key, or email leakage**.

### First Super Admin Bootstrap
```bash
FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json node scripts/create-super-admin.js --email your-admin@prasatek.com
```

### Firebase Admin SDK Credentials
`src/server/firebaseAdmin.ts` accepts any of:
- `FIREBASE_SERVICE_ACCOUNT_JSON` (inline JSON, Base64-encoded JSON, BOM/double-quoted JSON, or raw-newline PEM JSON — ideal for Vercel environment secrets)
- `FIREBASE_SERVICE_ACCOUNT_PATH` (local file path, e.g., `./serviceAccountKey.json`)
- `GOOGLE_APPLICATION_CREDENTIALS` (GCP Application Default Credentials)

## 19. Firestore Security Rules
[`firestore.rules`](firestore.rules) enforces strict least-privilege RBAC:
- Blocks plaintext `password` fields (`noSensitiveCredentialFields()`).
- Locks user self-creation to `role == 'student'` and blocks self-editing of `role`/`disabled`.
- Restricts `quizKeys/{quizId}` to `isAdmin()`, `auditLogs/{logId}` and `system/bootstrap` writes to server Admin SDK only (`allow write: if false`).
- Requires `isSuperAdmin()` for `announcements` and `system/settings` writes.

---

## 20. Technology Stack
Verified directly from `package.json`:
- **Frontend**: React `19.0.1`, React DOM `19.0.1`
- **Language**: TypeScript `7.0.2`
- **Bundler**: Vite `8.3.0`, `@vitejs/plugin-react` `6.1.1`
- **Backend / Serverless API**: Express `4.21.2`, Firebase Admin SDK `14.7.0`
- **Styling**: Tailwind CSS `4.3.3`, `@tailwindcss/vite` `4.3.3`, Autoprefixer `10.4.21`
- **Icons**: Lucide React `0.546.0`
- **Client Cloud SDK**: Firebase Web SDK `13.5.1`
- **Tooling**: `tsx` `4.21.0`, `esbuild` `0.25.0`, `dotenv` `17.2.3`

## 21. Project Architecture
- **UI Layer (`src/components/`)**: Workspace canvas, CCTV Lab workspace, Academy, Admin Console, and universal modals (`TroubleshootModal`, `EquipmentChecklistModal`, `DiagnosticReportModal`, `DeviceConfigModal`).
- **Engines (`src/engine/`)**: Pure deterministic TypeScript engines (`simulationEngine`, `routingEngine`, `stpEngine`, `iosCliEngine`, `ipUtils`, `ipAssistant`, `cableAssistant`, `topologyAnalyzer`, `labValidator`, `cctvEngine`, `guidedSetupEngine`, `networkTroubleshooter`, `cctvTroubleshooter`, `equipmentChecklist`).
- **Guided Libraries (`src/engine/guidedTasks/`, `src/data/`)**: 212 Network Guided tasks (`A–H`) and 228 CCTV Guided tasks (`A–I`).
- **Server API (`server.ts`, `src/server/`, `api/`)**: Express app bundled via `scripts/buildApiBundle.mjs` into `api/_apiAppBundle.mjs` for Vercel Node Serverless execution.
- **Services (`src/services/`)**: Singleton Firebase client, Custom Claim auth, cloud/local project sync, Academy persistence, and Admin CRUD.

## 22. Installation Instructions
Prerequisites: **Node.js >= 20** and **npm >= 10**.

```bash
git clone https://github.com/PRASA8591/Netlab.git
cd Netlab
npm install
```

## 23. Local Development Instructions
```bash
# Integrated Express + Vite dev server on http://localhost:3000
npm run dev

# TypeScript type check
npm run lint

# Full automated verification suite
npx tsx scripts/verifyApp.ts
```

## 24. Environment Configuration
Copy `.env.example` to `.env.local` for local configuration:

```bash
cp .env.example .env.local
```

Never place `FIREBASE_SERVICE_ACCOUNT_JSON`, private keys, or `*firebase-adminsdk*.json` files into `VITE_*` variables, Git commits, or client source files.

## 25. Firebase & Security Rules Deployment
1. Select project **`netlab-7c157`** in [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication > Sign-in method > Email/Password** and authorize `localhost` + `netlab.prasatek.lk`.
3. Publish [`firestore.rules`](firestore.rules) via **Firestore Database > Rules** or `firebase deploy --only firestore:rules`.

## 26. Automated Verification & Testing
Run all automated checks locally:
```bash
npx tsc --noEmit
npx tsx scripts/verifyApp.ts
npm run build
```
`scripts/verifyApp.ts` covers Firebase config/sanitization, `firestore.rules` RBAC, 15-course / 139-lesson curriculum integrity, interactive labs L1–L10, IPv4/VLSM/HTTP/HTTPS/FTP/SMB/ACL engines, Admin SDK credential parser (BOM, double-JSON, Base64, raw newlines, secret redaction), live HTTP RBAC & `/api/admin/health` leak checks, all 14 Network Templates, all 4 CCTV architectures + PoE/HDD gates, **212 Network Guided tasks**, **228 CCTV Guided tasks**, **Network & CCTV Troubleshooters**, **Equipment Checklist PoE headroom calculations**, **Integrated Virtual IT World & Multi-Floor Virtual IT Office Builder** (`blank`/`template`, `moveDepartmentBetweenFloors`, `structuralLinks` separation from device links, combined Integrated Simulator workflow, BFS NVR camera discovery, `runOfficePingTest`, embedded live IT World lab tabs), and the **71-section admin-free bilingual English/Sinhala User Guide** (`31` app-wide + `40` Office Builder deep-dive at `/guide`).

## 27. Production Build
```bash
npm run build
# Outputs static SPA to dist/ and bundles api/_apiAppBundle.mjs
npm start
```

## 28. Vercel Deployment
[`vercel.json`](vercel.json) rewrites `/api/(.*)` to [`api/index.ts`](api/index.ts) (importing the pre-bundled `api/_apiAppBundle.mjs`) and routes all non-API paths to `/index.html`.
1. Import `https://github.com/PRASA8591/Netlab` in Vercel.
2. Add **Server-Only** env var `FIREBASE_SERVICE_ACCOUNT_JSON` (for `netlab-7c157`; **no** `VITE_` prefix).
3. Optionally configure `VITE_FIREBASE_*` overrides if targeting another Firebase project.
4. Deploy `firestore.rules` and confirm `netlab.prasatek.lk` is listed under Firebase Auth **Authorized domains**.
5. Verify `GET https://netlab.prasatek.lk/api/admin/health` returns `"status": "ok"` after deployment.

## 29. Project Folder Structure
```text
.
├── .env.example
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE                   # Proprietary — All Rights Reserved (PrasaTek System Solutions)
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
│   ├── _apiAppBundle.mjs     # Pre-bundled Express ESM server for Vercel Serverless
│   └── index.ts
├── google-apps-script/
│   └── Code.gs               # Secure Google Apps Script email delivery Web App
├── GOOGLE_APPS_SCRIPT_SETUP.md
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
    │   ├── OtpInput.tsx
    │   ├── Dashboard.tsx
    │   ├── DeviceIcon.tsx
    │   ├── Navbar.tsx
    │   ├── ProfileModal.tsx
    │   ├── Workspace.tsx
    │   ├── academy/          # AcademyHome, LessonView, LessonDiagram, QuizRunner, CertificateModal
    │   ├── admin/            # AdminDashboard, AdminContentManager
    │   ├── cctv/             # CctvStartupScreen, CctvLabWorkspace, CctvCanvas, CctvPreviewModal, CctvGuidedTaskModal
    │   ├── itworld/          # VirtualOfficeBuilderView, VirtualWindowsPcView, TrafficMonitorView, AiNetworkEngineerView, CctvControlRoomView, ChallengeModeView, CareerModeView, ItToolsCenterView, AchievementsView
    │   │   └── office/       # OfficeSidebarTree, OfficeOverviewDashboard, OfficeFloorPlanView, OfficeDepartmentCanvas, OfficeTopologyView, OfficeReportModal, OfficeHowToUseView
    │   ├── modals/           # DeviceConfigModal, SwitchPortManagerPanel, ProNetworkSuiteModal, ProCctvToolsModal, GuidedTaskSelectorModal, TroubleshootModal, EquipmentChecklistModal, DiagnosticReportModal, NetworkToolsModal, NetworkTemplatesModal, ShareProjectModal
    │   └── workspace/        # TopologyCanvas, GuidedSetupPanel, DeviceLibrarySidebar, PropertiesSidebar, ConsoleBottomPanel
    ├── data/                 # curriculum/, networkTemplates.ts, cctvGuidedSteps.ts, cctvGuidedCatalog.ts, cctvGuidedPro.ts, appUserGuidePart1.ts, appUserGuidePart2.ts, officeUserGuide.ts, officeUserGuidePart2.ts
    ├── engine/               # ipUtils, ipAssistant, cableAssistant, switchPortEngine, advancedNetworkEngine, proToolsEngine, securityAuditEngine, guidedSetupEngine, guidedTasks/, networkTroubleshooter, cctvTroubleshooter, equipmentChecklist, routingEngine, stpEngine, simulationEngine, cctvEngine, officeEngine, officeBuildingEngine, iosCliEngine, labValidator, topologyAnalyzer
    ├── i18n/                 # translations.ts (EN + SI)
    ├── models/               # deviceCatalog.ts, deviceFactory.ts, cctvCatalog.ts, starterTopologies.ts
    ├── server/               # apiApp.ts, firebaseAdmin.ts, otpService.ts, emailService.ts, emailTemplates.ts
    ├── services/             # firebase.ts, authService.ts, otpAuthService.ts, projectService.ts, itWorldService.ts, academyService.ts, adminService.ts
    ├── types/                # network.ts, academy.ts, admin.ts, cctv.ts, itWorld.ts
    └── workspace/            # useWorkspaceHistory.ts
```

## 30. Security Architecture & Email OTP Authentication
- **Server-Verified Email OTP Registration**: Public registrations **do not** create a usable Firebase Auth account until a cryptographically random 6-digit OTP (`crypto.randomInt`) delivered via Google Apps Script (`prasateksystemsolutions8591@gmail.com`) is atomically verified and consumed on the server. Accounts are created via Firebase Admin SDK with `emailVerified: true` and strict default `student` role (client-supplied roles are ignored). Transient creation failures return a short-lived single-use `retryToken` without allowing OTP replay.
- **OTP Password Reset Flow**: Password recovery uses `/api/auth/password/request-otp` (enumeration-safe uniform HTTP 200 response), `/api/auth/password/verify-otp` (issues short-lived 10-minute reset grant bound strictly to the verified email & UID), and `/api/auth/password/reset` (updates password via Admin SDK and revokes active refresh tokens).
- **OTP Security Guarantees**: 5-minute TTL, max 5 wrong attempts before lockout, 60-second resend cooldown, max 5 sends/email/hour (plus IP cap), prior-code invalidation on resend, HMAC-SHA256 hashing (`OTP_HASH_SECRET`) with `crypto.timingSafeEqual`, atomic Firestore transactions, zero plain OTP storage/logging/API return, and explicit `allow read, write: if false;` rules on `otpChallenges`, `otpRateLimits`, and `passwordResetGrants`.
- **Google Apps Script Gateway**: See [`GOOGLE_APPS_SCRIPT_SETUP.md`](GOOGLE_APPS_SCRIPT_SETUP.md) and [`google-apps-script/Code.gs`](google-apps-script/Code.gs). Authenticated server-to-server via `GOOGLE_APPS_SCRIPT_SHARED_SECRET`; Gmail password is never stored or requested.
- **Required Server-Only Environment Variables (Vercel — NEVER prefix with `VITE_*`)**:
  - `FIREBASE_SERVICE_ACCOUNT_JSON` — Firebase Admin SDK Service Account JSON for `netlab-7c157`.
  - `GOOGLE_APPS_SCRIPT_URL` — Deployed `https://script.google.com/macros/s/.../exec` Web App URL.
  - `GOOGLE_APPS_SCRIPT_SHARED_SECRET` — 32+ byte secret matching Apps Script `SHARED_SECRET` property.
  - `OTP_HASH_SECRET` — Separate 32+ byte secret for HMAC-SHA256 OTP hashing.
- **API Endpoints**: `POST /api/auth/register/request-otp`, `POST /api/auth/register/verify-otp`, `POST /api/auth/password/request-otp`, `POST /api/auth/password/verify-otp`, `POST /api/auth/password/reset`, `POST /api/auth/otp/resend`.
- **No Plaintext Credentials**: Passwords are never saved to Firestore (`noSensitiveCredentialFields()` in `firestore.rules`) and never stored in `otpChallenges`.
- **Server-Verified RBAC**: Admin access depends exclusively on server-signed Firebase Custom Claims (`admin`, `superAdmin`).
- **Secret-Free Diagnostics**: `/api/admin/health`, `/api/health`, and client bundles never expose private keys, shared secrets, OTP codes, service account emails, or admin user emails.
- **API Key Restrictions**: Restrict Firebase Web API keys in Google Cloud Console by HTTP referrer (`localhost:*`, `https://netlab.prasatek.lk/*`).

## 31. Known Limitations
- **Simulated Hardware & Video**: Network packet flows, diagnostics, Traffic Monitor, Office Builder CCTV cameras/NVRs, and CCTV preview tiles are deterministic browser simulations—not a real building management system, physical network installation tool, live RTSP/ONVIF video stream, or real physical hardware telemetry.
- **CCTV Hardware Scope**: The verified CCTV hardware catalog contains 15 devices (`analog-bullet`, `analog-dome`, `ip-bullet`, `ip-dome`, `ptz-camera`, `indoor-camera`, `outdoor-camera`, `dvr`, `nvr`, `hybrid-dvr`, `poe-switch`, `ethernet-switch`, `cctv-router`, `cctv-monitor`, `hdd-storage`). Turret cameras are not currently modeled as a separate hardware type.
- **Educational Scope**: The Virtual IT Office Builder is designed for learning, practice, experimentation, and infrastructure planning in an educational environment. Physical distances, PoE wattage estimates, and rack/cable calculations are approximate engineering models.
- **PDF Export**: Diagnostic and Office Builder PDF reports use the browser's native Print / Save as PDF dialog (`window.print()`).
- **Local Guided Progress**: Guided task step progress is stored per project in browser `localStorage` and does not yet sync across devices via Firestore.
- **IPv6 Routing**: IPv6 syntax validation is implemented; full multi-hop OSPFv3 dynamic routing exchange is planned.

## 32. Troubleshooting
- **`Permission denied` in Firestore**: Confirm the latest [`firestore.rules`](firestore.rules) are published in Firebase Console (`netlab-7c157`) and sign out/in after Custom Claim updates.
- **`Admin SDK Server Credentials Not Mounted`**: Check `GET /api/admin/health` and verify `FIREBASE_SERVICE_ACCOUNT_JSON` (server-only, never `VITE_*`) is mounted on Vercel or in `.env.local` for local dev.
- **`auth/unauthorized-domain`**: Add your preview/production domain under **Firebase Console > Authentication > Settings > Authorized domains**.
- **Guest projects missing after login**: Guest projects live in `localStorage` under `prasatek_netlab_guest_projects_v1`. Use **Transfer All to Cloud** on the Dashboard.

## 33. License Information — Proprietary (All Rights Reserved)
**Copyright © 2026 PrasaTek System Solutions. All Rights Reserved.**

PrasaTek NetLab's original source code, UI/UX design, logo, graphics, bilingual Academy curriculum, guided task libraries, simulation/troubleshooting engines, and documentation are **proprietary software** and may **not** be copied, modified, redistributed, sublicensed, rebranded, or used commercially without explicit written permission from **PrasaTek System Solutions**.

All third-party open-source packages (React, TypeScript, Vite, Tailwind CSS, Express, Lucide React, Firebase SDKs, etc.) and fonts remain governed by their respective original open-source licenses and copyright notices. See [`LICENSE`](LICENSE) for full terms.

## 34. Developer Information & Credits
- **Developed & Owned By**: **PrasaTek System Solutions**
- **Platform**: [PrasaTek NetLab](https://netlab.prasatek.lk)
- **GitHub**: [https://github.com/PRASA8591/Netlab](https://github.com/PRASA8591/Netlab)
- **Contact & Licensing**: `punsaraprasanna@gmail.com`
- **Third-Party Credits**: Built with React, TypeScript, Vite, Tailwind CSS, Express, Lucide Icons, Firebase, and Google Fonts (`Noto Sans Sinhala`, `Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`).
