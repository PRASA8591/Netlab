# Changelog

All notable changes to **PrasaTek NetLab** by **PrasaTek System Solutions** are documented in this file.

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
