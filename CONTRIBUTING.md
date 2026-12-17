# Contributing to PrasaTek NetLab

Thank you for helping improve **PrasaTek NetLab** (*Advanced Online Network Simulator & Bilingual Networking Academy*), developed by **PrasaTek System Solutions**.

## Code of Conduct

- Be respectful, constructive, and collaborative in issues, discussions, and pull requests.
- Keep educational content accurate, clear, and accessible for both beginner and advanced learners.

## Development Workflow

1. Fork this repository and clone your fork locally.
2. Create a feature or bugfix branch from `main` (for example, `feat/ospf-area-hints` or `fix/firestore-sync-retry`).
3. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Make targeted, modular changes in TypeScript and React (`src/`).
5. Verify TypeScript types, build output, and automated simulator/curriculum tests before opening a Pull Request:
   ```bash
   npm run lint
   npm run build
   npx tsx scripts/verifyApp.ts
   ```

## Standards & Requirements

- **TypeScript Strictness**: Keep `tsc --noEmit` error-free (`npm run lint`).
- **Bilingual Integrity**: Any Academy UI or curriculum additions must provide complete, meaningful translations in both **English (`en`)** and **Sinhala (`si`)**.
- **Simulator Honesty**: Lab validators and diagnostic tools (`src/engine/`) must run against real simulated topology and packet engine states—never mock pass/fail outputs.
- **Security & Privacy**:
  - Never commit `.env`, `.env.local`, service account JSON keys, passwords, or private credentials.
  - Keep `firestore.rules` aligned with Firebase Auth Custom Claims (`request.auth.token.admin == true`) and strict owner checks (`request.auth.uid == uid`).
  - Use safe React bindings (no `dangerouslySetInnerHTML`, `window.alert`, or `window.open`).

## Pull Request Checklist

- [ ] `npm run lint` passes with zero errors
- [ ] `npm run build` completes cleanly
- [ ] `npx tsx scripts/verifyApp.ts` passes all checks
- [ ] Updated `CHANGELOG.md` and `README.md` if adding user-facing features or schema changes
- [ ] Confirmed no secrets or Firebase admin keys are staged
