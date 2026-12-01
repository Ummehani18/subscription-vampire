# Subscription Vampire

> Find the recurring charges silently draining your bank account.

Upload a bank statement (CSV, Excel .xlsx or text-based PDF), see every subscription "vampire" feeding on you in a Blood Meter, and stake the ones you don't need. **Your statement is processed in your browser and is not sent anywhere by the app.**

Built for Kiroween 2026 with Kiro (specs, steering, property-based testing).

**Live demo:** https://subscription-vampire.vercel.app/

## What it does
- **Upload** a bank statement as CSV, Excel (`.xlsx`) or text-based PDF (up to 10 MB), or click **Try with sample data** for a bundled synthetic statement. Excel and PDF files are converted to a table in the browser and then go through the same analysis as a CSV.
- **Reads Indian bank exports:** finds the header after any preamble, and handles separate withdrawal/deposit columns, a signed amount column, or Dr/Cr markers. If the columns can't be detected, a **column mapper** lets you pick them, with a "Flip sign" toggle and a live preview. Rows with an unreadable date or amount are skipped and counted.
- **Detects recurring charges** (weekly, every 28 days, monthly, quarterly, yearly) from UPI, NACH, ACH, ECS, POS and AUTOPAY narrations, using fixed rules, not AI.
- **Two tiers:** known **Subscriptions** count toward the Blood Meter straight away. **Other recurring payments** such as rent stay out until you click "Count it".
- **Blood Meter** shows the yearly drain and its monthly equivalent.
- **Badges:** price hike or drop, possible duplicate (for example two music services), and possibly cancelled. "Possibly cancelled" means the last charge is more than 1.5 periods before the **latest transaction date in the uploaded statement**, not before today's date. An old statement can therefore show a subscription as active even if you cancelled it since.
- **Keep, Stake it, Dismiss and Undo** on every card, with "Saved per year" updating as you go.
- **How to cancel:** steps checked against the provider's own help page, with a "last verified" date, or general steps for other merchants. Always verify in your app, because steps change.
- **Export Stake List** as a Markdown file (`stake-list.md`) generated in the browser, and **Clear all data** to start again.

### Small screens
The layout is built mobile-first and is designed to work down to 360 px wide. On the dashboard, below 1024 px, a bottom tab bar offers Home, Guide and Export, and a menu button in the header opens a slide-in drawer with Dashboard, How to Cancel, Export List, Clear All Data and the privacy note. From 1024 px the same links sit in a left sidebar.

## Privacy
- **Local processing.** Your CSV, Excel or PDF file is read and analysed in the browser tab. The app has no backend and no analytics, and it does not transmit your bank statement data.
- **No browser storage.** The app's code does not use `localStorage`, `sessionStorage`, IndexedDB or cookies for your data. Results live in memory, so refreshing the page clears everything.
- **Excel and PDF libraries are bundled.** The Excel reader and the PDF reader (pdf.js, including its worker file) are loaded on demand from the site's own build output, not from a CDN.
- **Content Security Policy.** The production build ships a CSP with `connect-src 'self'`, so the page cannot send data to other servers. The CSP is added at build time only: the development server (`npm run dev`) does **not** have it.
- **Fonts are self-hosted.** There are no requests to Google Fonts or other CDNs.
- **Local files only.** The sample statement is bundled into the app, and the Stake List is created locally. The cancel-guide links are ordinary links that open the provider's site only if you click them.
- **Hosting.** The live demo is served by a hosting provider (Vercel). Like any web host, it may process server-level request metadata (such as IP address and requested URLs) independently of the app. That metadata does not include your statement, because the file is never uploaded.

## Run locally
Requires Node.js 22.13 or later (the PDF reader, pdfjs-dist 6, declares Node 22.13 or 24+ as its minimum; Vitest 5 declares 22.12 or later).

```bash
npm install
npm run dev       # development server (no CSP)
npm run test      # unit and property-based tests (Vitest + fast-check), single run
npm run build     # type-check and production build into dist/
npm run preview   # serve the production build locally (CSP active)
```

**Test status.** At the last check (1 Dec 2026), 986 of 988 tests passed. The 2 failures are layout tests in `tests/ui/dashboardLayout.test.ts` and `tests/ui/dashboardDesktop.test.ts`. They search `src/index.css` with patterns that expect `\n` line endings, and they fail on a Windows checkout where Git converts files to CRLF. This looks like a test-portability problem rather than a layout bug, but it has not been confirmed on another platform. Treat the suite as not fully green until that is fixed.

To try other bank layouts, upload the synthetic fixtures in `tests/fixtures/` (`sbi-style.csv`, `icici-style.csv`). They include a price drop and possibly cancelled subscriptions.

## Deploy
It is a static site. On Vercel or Netlify, import the GitHub repository and use:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output / publish directory | `dist` |

No environment variables or server functions are needed.

## How it was built
Spec-driven with Kiro: requirements, design and tasks live in `.kiro/specs/subscription-vampire/`, a separate presentation spec is in `.kiro/specs/horror-theme/`, and project rules are in `.kiro/steering/`. The main spec describes a CSV-only importer. Excel and PDF import, and the later dashboard redesign and stake animation, were added afterwards and are not covered by those specs. Core logic in `src/core/` is pure TypeScript with example tests and fast-check property tests (for example: parsing amounts and dates round-trips, merchant normalisation is idempotent, detection does not depend on row order, and savings plus remaining drain always add up). See `KIRO_LOG.md` for the build log.

## Known limitations
- Refunds and reversals are not matched to the debits they cancel.
- Aggregator narrations (BillDesk, Razorpay, PayU) hide the real merchant, so those charges can be grouped together or missed.
- Foreign-currency charges vary with the exchange rate, which can break amount stability or look like a price change.
- Fortnightly, bi-monthly and half-yearly cadences are not detected.
- A file containing multiple accounts is not supported.
- Dates are read day-first; `MM/DD` dates are not supported.
- CSV files should be UTF-8; other encodings may be misread.
- Supported files: CSV, Excel (`.xlsx`) and text-based PDF, all read in the browser. Old `.xls` files are refused with a message asking you to save as `.xlsx` or `.csv`.
- Scanned (image-only) PDFs are not supported, because there is no OCR. A PDF with no readable text is refused.
- PDF tables are rebuilt from text positions, so an unusual bank layout can come out wrong, or fall back to the column mapper, or be rejected as having no recognisable table. Check the preview, or use the bank's CSV or Excel export.
- For an Excel workbook with several sheets, only one sheet is read: the first sheet that contains a header row (a date-like and a narration-like cell), or, if none does, the sheet with the most non-empty rows. Other sheets are ignored. Password-protected or damaged workbooks and PDFs are refused.
- Checked cancellation guides exist for Netflix, Spotify, YouTube Premium, ChatGPT and Sony LIV (last verified 22 Nov 2026). Other merchants get general steps.

## Credits
- **Artwork** (the vampire and ghost illustrations in `public/images/`): **TODO: source, author and license to be confirmed by the project owner before publishing.** No attribution is recorded in this repository.
- **Fonts:** [Cinzel](https://fonts.google.com/specimen/Cinzel) and [Inter](https://rsms.me/inter/), both under the SIL Open Font License 1.1, self-hosted through the `@fontsource/cinzel` and `@fontsource-variable/inter` packages.
- **Brand icons:** single-colour logos from [Simple Icons](https://simpleicons.org/) (version 11.14.0, CC0 1.0), copied into `src/ui/brandGlyphs.ts`. They are used only to identify merchants found in your own statement. The names and logos are trademarks of their respective owners, who do not endorse this project.
- **Libraries:**

  | Library | License | Used for |
  |---|---|---|
  | React 18 | MIT | UI |
  | Vite 8, @vitejs/plugin-react | MIT | Dev server and build |
  | Tailwind CSS 4 | MIT | Styling |
  | Papa Parse | MIT | CSV parsing |
  | read-excel-file | MIT | Excel (`.xlsx`) reading |
  | pdfjs-dist (pdf.js) | Apache-2.0 | PDF text extraction |
  | TypeScript | Apache-2.0 | Type checking |
  | Vitest, fast-check | MIT | Tests |

- **Cancellation instructions** are written from the linked merchant help pages (see `src/data/cancelGuides.ts`) and last checked on 22 Nov 2026. They are not official guidance from those companies and can go out of date.

## License
MIT. See [LICENSE](LICENSE).
