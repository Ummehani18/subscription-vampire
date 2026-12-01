# Kiro Usage Log — Subscription Vampire

This log documents how Kiro was used throughout the development of Subscription Vampire, including specification reviews, steering, implementation, testing, defect discovery, manual verification and deployment. Dates come from the Git history. Where the repository records a change but not how it was made, the entry says so.

## Day 1 — Project Specification and Steering

- **Kiro feature:** Spec / Steering
- **What I did:** Created the initial specification using EARS-style requirements, followed by the design document and task breakdown before implementation. Configured steering files for product context, technology choices and project structure, along with design-theme and testing guidance using file-matching rules.
- **Result / impact:** Established a spec-driven development workflow before writing application code. The requirements, design, task breakdown and steering documents provided a structured reference for implementation and verification.
- **Observation:** The spec, steering files and sample data were committed first (22 Nov 2026, `d087147`), before the project scaffold (23 Nov 2026, `27f7f46`).

## Day 2 — Second Specification Review

- **Kiro feature:** Spec / Steering
- **What I did:** Completed two specification review rounds and resolved approximately 20 issues before writing any source code.
- **Result / impact:** Fixed specification inconsistencies, including Spotify failing the stability rule and P7/P8 being impossible to satisfy as written. Synchronized requirements, design, tasks, testing, design-theme, data documentation and known limitations.
- **What surprised me or what I'd change:** Sample CSV validation exposed rule inconsistencies before implementation. I stopped further specification reviews and moved to scaffolding.

## Days 2–7 — Implementation

### Scaffold — Task 1.1

- **Kiro feature:** Spec / Steering / IDE
- **What I did:** Asked Kiro to scaffold only Task 1 using the approved specification and steering guidance.
- **Result / impact:** Set up Vite, React 18, strict TypeScript, Tailwind CSS v4, Vitest and fast-check. Self-hosted fonts and a build-time Content Security Policy were incorporated in line with the privacy requirements, including `connect-src 'self'`.
- **Observation:** The CSP is injected only by the production build (`vite.config.ts`), so the development server runs without it.

### Property-Based Testing Finds Real Defects — Tasks 2–6

- **Kiro feature:** PBT (Property-Based Testing)
- **What I did:** Asked Kiro to implement the specification's properties P1–P11 using fast-check, without weakening the properties to make the tests pass.
- **Result / impact:**
  - P1–P3 (amounts and dates) passed their initial property tests.
  - P5 exposed an IFSC-stripping defect that erased a four-letter merchant name attached to a reference beginning with `AAAA0000000`.
  - P4 exposed two merchant-normalization idempotence defects: an anchored alias hidden behind a meaningless segment (`12/CR/LINKEDIN+UPI-`) and a month-name date rule that incorrectly interpreted `DECATHLON` as a date.
  - Fixed the defects and retained the shrunk counterexamples as regression tests.
  - An example test exposed a confidence value of `0.9999999999999999` for a perfect detection, which was corrected.
  - Mutation checks confirmed that P6, P10 and P11 fail when the implementation is deliberately broken.
- **Observation:** The defects were found in the merchant-normalization properties (P4, P5), not in the amount and date properties (P1–P3).

### Specification Checked Against Synthetic Bank Data — Tasks 3 and 5

- **Kiro feature:** Spec / IDE / Testing
- **What I did:** Created synthetic SBI-style and ICICI-style statement fixtures and checked the sample CSV results against the documented expectations in `data/README.md`.
- **Result / impact:**
  - Parsing tests reconcile parsed transaction amounts against running balance columns in the fixtures.
  - Recurring detection matched the documented expected results: seven Subscriptions, rent classified as Other recurring, and no possibly cancelled payments.
  - Used synthetic statement data rather than real customer banking information.
- **Observation:** All fixtures in `tests/fixtures/` and `data/` are synthetic. No real statements are in the repository.

### Specification Consistency Review — After Task 6

- **Kiro feature:** Spec
- **What I did:** Asked Kiro to compare Requirement 5.4 with the duplicate-detection rule documented in the design.
- **Result / impact:** Identified an inconsistency: the design excluded dismissed and possibly cancelled recurring payments, while the requirement did not explicitly state those exclusions. Updated Req 5.4 and added a clarifying line to the design. No code change was needed.
- **Observation:** The fix was a documentation change only (commit `4d2e2d2`).

### UI Implementation and Manual Checkpoints — Tasks 7–9

- **Kiro feature:** Spec / Steering / IDE / Testing
- **What I did:** Used Kiro to implement the upload flow, column mapper, dashboard, cancellation guides and export functionality. Manually verified the browser checklist for each task before marking it complete. The cancellation-guide toggle was moved from Task 8 to Task 9.
- **Result / impact:**
  - UI logic was organized into testable modules, including the reducer, dashboard model and Markdown builder, which could be tested in Node without additional packages.
  - A contrast test reads palette values from CSS and checks WCAG AA contrast pairs.
  - Cancellation steps were checked against provider help pages on 22 November 2026 for Netflix, Spotify, YouTube Premium, ChatGPT and Sony LIV. Other providers use generic guidance instead of unverified instructions.
  - Manually verified the upload, dashboard, keyboard navigation, responsive layout, accessibility checkpoints, cancellation guides, export and reset functionality.
- **Observation:** The UI tests in `tests/ui/` run in the Node test environment against pure modules, not in a browser. The browser checks were manual.

### Final Accessibility, Documentation and Deployment — Task 10

- **Kiro feature:** Spec / Steering / IDE / Testing
- **What I did:** Completed the final accessibility audit, documentation review and deployment-related checks. Manually verified the deployed application and the applicable final checklist items.
- **Result / impact:**
  - Verified keyboard navigation, visible focus indicators, responsive layout at 360px, reduced-motion behaviour and applicable contrast checks.
  - Reviewed the README, project documentation, license visibility and live deployment details.
  - Deployed the application to Vercel: https://subscription-vampire.vercel.app/
  - Completed the final project checklist with the remaining documentation and deployment verification.
- **Observation:** The manual browser checks are recorded only in this log. They are not automated.

## Later work (after the original CSV-only spec)

The entries below describe work done after the main spec was marked complete on 23 Nov 2026. The main spec (`.kiro/specs/subscription-vampire/`) still describes a CSV-only importer. Where an entry says the repository does not record how a change was made, I am not claiming Kiro generated it.

### Horror theme spec — 23 Nov 2026

- **Kiro feature:** Spec
- **What I did:** Added a second spec, `.kiro/specs/horror-theme/` (requirements, design, tasks), for a presentation-only redesign. It names the few places where it overrides the main spec (the coffin-lid delay, the display font, and the dashboard layout and privacy-badge position).
- **Result / impact:** The main spec stays authoritative for detection, savings, decisions, export and privacy. Commit `a3cbac9`.
- **Observation:** This spec defines the stake effect and the Blood Vial. The later redesign and animation commits implement parts of it.

### Dashboard redesign, Excel and PDF import — 30 Nov 2026

- **Kiro feature:** Not recorded in the repository.
- **What I did:** Commit `3f468e2` ("feat: redesign subscription vampire dashboard") added the redesigned dashboard, splash screen and sidebar drawer, and also added Excel (`.xlsx`) and text-based PDF import (`src/ui/statementReaders.ts`, `src/core/importFormats.ts`, `src/core/pdfTable.ts`, `src/core/tableToCsv.ts`, with `read-excel-file` and `pdfjs-dist` as new dependencies). `src/ui/fileIntake.ts` already existed from the CSV upload work (`89ade60`) and was extended for the new formats. A follow-up commit, `771c67f`, polished the mobile upload and dashboard screens.
- **Result / impact:** Excel and PDF files are converted to CSV text in the browser and then use the existing parser and detector. Legacy `.xls` files and scanned PDFs are refused with a message. For multi-sheet workbooks only one sheet is read: the first with a header row, otherwise the one with the most rows. Tests were added in the same commit (`tests/importFormats.test.ts`, `tests/pdfTable.test.ts`, `tests/ui/importPipeline.test.ts`).
- **Observation:** Excel and PDF import was added in the same commit as the redesign. It is not described in `requirements.md`, `design.md` or `tasks.md`, so it was built outside the spec-first workflow, and its requirements exist only in code and tests.

### Stake animation — 1 Dec 2026

- **Kiro feature:** Not recorded in the repository.
- **What I did:** Commit `7c02d3d` ("feat: add vampire staking animation") added `src/ui/stakeFx.ts` and the card effect, with tests in `tests/ui/stakeFx.test.ts`. The Blood Meter drain is delayed until the effect has played, and Undo, Keep or Dismiss ends the effect immediately.
- **Observation:** The animation is part of the horror-theme spec's stake effect. The repository does not record how much of it was written with Kiro.

### Agent hook — 1 Dec 2026

- **Kiro feature:** Hooks
- **What I did:** Added one agent hook, `.kiro/hooks/ui-typecheck-on-save.json`, triggered on `PostFileSave` for `.ts` and `.tsx` files under `src/ui/` (commits `d088fc5` and `f6bd9f9`). It runs the TypeScript check `npx tsc --noEmit`.
- **Result / impact:** At first the hook seemed to do nothing. Kiro's log showed that it had been loaded ("v2 hooks loaded 1 standalone hooks"), the matcher matched the saved path, and `tsc` passes silently, so a successful run shows no output. To confirm, the command was temporarily changed to write timestamped lines to `.kiro/hook-last-run.txt`. After a whitespace-only save of `src/ui/layout.ts` on 1 Dec 2026, the file showed "hook fired" at 12:50:56 and "tsc finished" at 12:51:01, with no type errors between them.
- **Observation:** After the check, the hook command was restored to `npx tsc --noEmit` and the marker file was deleted. The hook has no visible output on success, so a passing type check looks the same as the hook not running.

---

## Development Summary

- **Development approach:** Spec-driven development using requirements, design, tasks and steering before implementation. Later work (Excel and PDF import, the redesign and the stake animation) was done outside the original CSV-only spec.
- **Testing approach:** Unit tests, example-based tests, property-based testing with fast-check, mutation checks and manual browser verification. At the last check on 1 Dec 2026, 986 of 988 tests passed. The 2 failures are layout tests that search `src/index.css` for `\n` line endings and fail on a Windows checkout with CRLF files. The suite is not fully green until that is fixed.
- **Notable defect discovery:** Property-based testing exposed edge cases in amount handling, date handling, merchant normalization and confidence calculations.
- **Privacy approach:** Client-side processing of uploaded statement data without an application backend for statement data. See the README Privacy section for what the code does and does not do.
- **Deployment:** Vercel.
- **Project repository:** https://github.com/Ummehani18/subscription-vampire
- **Live application:** https://subscription-vampire.vercel.app/

## Scope of Kiro Usage

Kiro was used for specification-driven development, steering, implementation assistance, property-based test generation, consistency reviews, defect investigation, one agent hook and project documentation.

The repository does not record how much of the later redesign, Excel and PDF import, and stake animation was done with Kiro, so this log does not claim it.

Implementation and test outcomes were reviewed through automated tests, manual browser checks and project verification rather than treating generated output as automatically correct.
