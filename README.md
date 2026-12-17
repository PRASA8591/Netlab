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
- Interactive drag-and-drop network topology canvas with zoom, pan, grid snap, multi-selection, copy/paste, undo/redo, and device grouping.
- Real IPv4 L1/L2/L3 packet forwarding engine (`Ping`, `Traceroute`, `DNS`, `DHCP`, `HTTP`, `FTP`, `SMTP/POP3`, `Print`, `ARP`, `STP`, `RIPv2`, `OSPF`, `NAT/PAT`, `ACLs`).
- Cisco IOS-inspired interactive device CLI (`Router`, `L2 Switch`, `L3 Switch`, `Firewall`, `PC/Server` terminal).
- Real-time & Step-by-Step simulation playback controls with speed adjustment (`simulationSettings`).
- **PrasaTek NetLab Academy**: 10 progressive levels (90 full bilingual lessons in English & Sinhala) with SVG architecture diagrams, quizzes, interactive simulator labs, bookmarks, notes, achievements, and PrasaTek certificates.
- 10-in-1 **Network Engineering Toolbox** (`Subnet`, `VLSM`, `IP Planner`, `Binary/Hex Converter`, `Protocol Reference`, `Bilingual Glossary`, `DHCP Scope`, `MAC Lookup`, `Topology Analyzer`, `Platform Docs`).
- Guest Mode (`localStorage`), Cloud Firestore project storage, project sharing (`view` / `edit`), revision history, JSON/SVG/PNG export, JSON import, and verified guest-to-cloud migration with per-project progress and retry support.

### Planned Features (Roadmap)
- IPv6 addressing, SLAAC, and dual-stack routing simulation.
- BGP multi-AS routing and site-to-site IPsec VPN tunnel visualization.
- Automated Playwright end-to-end browser UI test suite against Firebase Local Emulator Suite.

### Experimental Features
- Live collaborative shared topology editing via Firestore `onSnapshot` subscriptions on `/sharedProjects/{projectId}` (currently available for authenticated collaborators when sharing mode is set to `edit`).

---

## 6. Network Simulator Features
- Interactive HTML5/SVG canvas supporting drag-and-drop placement, box selection, multi-device drag, and connection inspection.
- 6 physical/wireless cable media types: **Copper Straight-Through**, **Copper Crossover**, **Fiber Optic**, **Serial DCE/DTE**, **Console (RS-232)**, and **802.11 Wireless Link**.
- Live link status indicators, animated packet hops, console simulation event log, and undo/redo history stack (`useWorkspaceHistory`).
- Auto-save drafts in `localStorage` (`prasatek_netlab_autosave_v1_*`) plus debounced cloud sync with accurate **Saving / Saved / Save Failed (Retry)** indicators.

## 7. Device Library
PrasaTek NetLab includes **22 configurable network & end devices** across 3 categories (`src/models/deviceCatalog.ts`):

| Category | Devices Implemented |
| --- | --- |
| **End Devices (8)** | PC Workstation (`PT-PC-2400`), Laptop (`PT-LAP-1600`), Enterprise Server (`PT-SRV-E500`), Printer (`PT-PRN-310`), Network Printer (`PT-NPRN-800`), IP Phone (`PT-VOIP-7960`), Tablet (`PT-TAB-11`), Smartphone (`PT-PHN-5G`) |
| **Network Devices (10)** | Ethernet Hub (`PT-HUB-8P`), Layer 2 Switch (`PT-SW-2960`), Layer 3 Switch (`PT-SW-3560`), Router (`PT-RTR-2911`), Wireless Router (`PT-WRT-300N`), Access Point (`PT-AP-1240`), Firewall (`PT-ASA-5506`), Broadband Modem (`PT-MOD-DOCSIS`), Network Bridge (`PT-BRG-2P`), Signal Repeater (`PT-RPT-L1`) |
| **Network Infrastructure (4)** | WAN Cloud (`PT-CLD-WAN`), Internet Cloud (`PT-INET-GW`), Generic Network (`PT-GEN-NET`), Custom Device (`PT-CUST-01`) |

## 8. Network Configuration Capabilities
- **IPv4 & Addressing**: Static IP, Subnet Mask, Default Gateway, DNS Server, DHCP dynamic lease discovery (`DORA` simulation), MAC table & ARP cache inspection.
- **L2 Switching**: 802.1Q VLAN creation (`1`, `10`, `20`, custom), Access & Trunk port modes, allowed VLAN lists, Spanning Tree Protocol loop detection (`stpEngine.ts`).
- **L3 Routing**: Directly connected routes, Static Routes, RIPv2, and OSPF dynamic route computation (`routingEngine.ts`), plus L3 Switch SVIs/routed uplinks.
- **Network Services (`Enterprise Server`)**: DHCP Pools, DNS `A` records, HTTP web pages, FTP file listings, SMTP/POP3 mailbox accounts, and NTP sync.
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

## 16. Authentication
- **Guest Mode**: Full simulator and Academy access stored in browser `localStorage`; no registration required.
- **Email & Password Registration / Sign In / Password Reset**: Powered by Firebase Auth (`authService.ts`). Passwords are never stored in Firestore.
- **Role-Based Access**: Self-registration always assigns `role: 'student'`. Administrator access (`AdminPanelModal`) requires a server-issued **Firebase Auth Custom Claim** (`admin: true`).

---

## 17. Technology Stack
Verified directly from `package.json`:
- **Frontend**: React `19.0.1`, React DOM `19.0.1`
- **Language**: TypeScript `7.0.2`
- **Bundler / Dev Server**: Vite `8.3.0`, `@vitejs/plugin-react` `6.1.1`
- **Styling**: Tailwind CSS `4.3.3`, `@tailwindcss/vite` `4.3.3`, Autoprefixer `10.4.21`
- **Icons**: Lucide React `0.546.0`
- **Backend / Cloud SDK**: Firebase Web SDK `13.5.1` (Auth + Cloud Firestore)
- **Utilities / Tooling**: `tsx` `4.21.0`, `esbuild` `0.25.0`, `dotenv` `17.2.3`, `express` `4.21.2`

## 18. Project Architecture
- **Presentation Layer (`src/components/`)**: Modular workspace canvas, sidebars, configuration modals, dashboard, auth/profile modals, and Academy pages.
- **Simulation & Validation Engine (`src/engine/`)**: Pure deterministic TypeScript engines (`simulationEngine.ts`, `routingEngine.ts`, `stpEngine.ts`, `iosCliEngine.ts`, `ipUtils.ts`, `topologyAnalyzer.ts`, `labValidator.ts`).
- **Cloud & Local Persistence Layer (`src/services/`)**: Singleton Firebase client, race-free auth/profile service, serialized cloud/local project storage with verified guest migration, and Academy progress persistence.
- **Bilingual Curriculum (`src/data/curriculum/`)**: 10 typed TypeScript level modules generating all 90 bilingual lessons and quizzes.

---

## 19. Installation Instructions
Prerequisites: **Node.js >= 20** and **npm >= 10**.

```bash
# 1. Clone the repository
git clone https://github.com/<your-org>/prasatek-netlab.git
cd prasatek-netlab

# 2. Install dependencies
npm install
```

## 20. Local Development Instructions
```bash
# Start Vite dev server on http://localhost:3000
npm run dev

# Run TypeScript type check
npm run lint

# Run automated simulation, curriculum & Firebase integrity checks
npx tsx scripts/verifyApp.ts
```

## 21. Environment Configuration
Copy `.env.example` to `.env.local` if deploying with custom Firebase project overrides (otherwise PrasaTek NetLab falls back cleanly to `netlab-7c157`):

```bash
cp .env.example .env.local
```

See [`.env.example`](.env.example) for the complete list of `VITE_FIREBASE_*` keys.

> **Important Security Note**: Firebase Web SDK parameters (`apiKey`, `projectId`, `appId`, etc.) are **public client-side configuration** required by browser SDKs—not private secrets. Never place Firebase Admin service account JSON files, private keys, or database passwords in `.env`, `README.md`, or GitHub. Real protection comes from **Firestore Security Rules** and **HTTP referrer / API restrictions** configured in Google Cloud Console.

## 22. Firebase Setup
1. Open [Firebase Console](https://console.firebase.google.com/) and select project **`netlab-7c157`** (or your own project).
2. Enable **Authentication > Sign-in method > Email/Password**.
3. Provision **Cloud Firestore Database** in production mode.
4. Under **Authentication > Settings > Authorized domains**, add `localhost` and your production Vercel domain (`*.vercel.app` or custom domain).
5. *(Optional Admin Setup)* To grant a trusted user Admin access for the Academy Admin Console, assign a Firebase Custom Claim (`{ admin: true }`) using the Firebase Admin SDK in a secure script or Cloud Function:
   ```js
   await admin.auth().setCustomUserClaims(uid, { admin: true });
   ```

## 23. Firestore Security Rules Setup
Publish [`firestore.rules`](firestore.rules) directly in Firebase Console or via CLI:

### Via Firebase Console (Recommended Quick Publish)
1. Open **Firebase Console > Project `netlab-7c157` > Firestore Database > Rules**.
2. Copy the entire contents of [`firestore.rules`](firestore.rules) in this repository.
3. Paste into the Rules editor and click **Publish**.

### Via Firebase CLI
```bash
npm install -g firebase-tools
firebase login
firebase use netlab-7c157
firebase deploy --only firestore:rules
```

## 24. Production Build
```bash
npm run build
# Outputs production static bundle to dist/
npm run preview
```

## 25. Vercel Deployment
[`vercel.json`](vercel.json) is pre-configured with `"framework": "vite"`, `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`, and SPA route fallback rewrites (`/(.*) -> /index.html`).

1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Optionally add `VITE_FIREBASE_*` environment variables under **Project Settings > Environment Variables**.
3. Deploy — **Live Deployment URL**: `[Configure your deployed Vercel URL, e.g. https://prasatek-netlab.vercel.app]`.
4. Add your deployed Vercel hostname to **Firebase Console > Authentication > Settings > Authorized domains**.

## 26. GitHub Deployment Workflow
```bash
git status
git add .
git commit -m "chore: repair Firebase Firestore integration and finalize bilingual Academy"
git push origin main
```
Repository URL placeholder: `https://github.com/<your-org>/prasatek-netlab` *(replace with your published repository URL)*.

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
├── public/
│   └── assets/aistudio/logo_fafb7d08.png
├── scripts/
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
    │   ├── academy/          # AcademyHome, LessonView, LessonDiagram, QuizRunner, CertificateModal, AdminPanelModal
    │   ├── modals/           # DeviceConfigModal, NetworkToolsModal, ShareProjectModal
    │   └── workspace/        # TopologyCanvas, DeviceLibrarySidebar, PropertiesSidebar, ConsoleBottomPanel
    ├── data/curriculum/      # lessonBuilder.ts + level1.ts .. level10.ts + index.ts
    ├── engine/               # ipUtils, routingEngine, stpEngine, simulationEngine, iosCliEngine, labValidator, topologyAnalyzer
    ├── i18n/                 # translations.ts (EN + SI)
    ├── models/               # deviceCatalog.ts, deviceFactory.ts, starterTopologies.ts
    ├── services/             # firebase.ts, authService.ts, projectService.ts, academyService.ts
    ├── types/                # network.ts, academy.ts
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
