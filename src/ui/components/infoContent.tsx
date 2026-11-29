import type { ReactNode } from 'react';

export type InfoKey = 'how' | 'about' | 'privacy';

/** Header navigation order and labels. */
export const INFO_LINKS: ReadonlyArray<{ key: InfoKey; label: string }> = [
  { key: 'how', label: 'How it works' },
  { key: 'about', label: 'About' },
  { key: 'privacy', label: 'Privacy' },
];

const STEPS = [
  { title: 'Upload', text: 'Choose a bank statement (CSV, Excel or text-based PDF), or try the sample data.' },
  { title: 'Review', text: 'See the recurring charges we found and what they cost each year.' },
  { title: 'Stake', text: 'Mark the ones to cancel, follow the cancel guide, and export your Stake List.' },
] as const;

/** The text that used to sit in the landing page sections, now shown in modals. */
export const INFO: Readonly<Record<InfoKey, { title: string; body: ReactNode }>> = {
  how: {
    title: 'How it works',
    body: (
      <ol className="flex flex-col gap-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-rose/15 bg-white/5 p-3">
            <span
              aria-hidden="true"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-rose/60 text-sm text-rose"
            >
              {index + 1}
            </span>
            <span className="flex flex-col">
              <span className="font-display text-lg text-bone">{step.title}</span>
              <span className="text-sm text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    ),
  },
  about: {
    title: 'About',
    body: (
      <p className="text-muted">
        Subscription Vampire finds recurring charges in Indian bank statements: UPI, NACH and card mandates. Detection is
        rule-based, so it can miss a charge or misread one. Check each result before you cancel anything.
      </p>
    ),
  },
  privacy: {
    title: 'Privacy',
    body: (
      <p className="text-muted">
        Your statement (CSV, Excel or PDF) is read and analysed inside this browser tab. It is never uploaded, and the page is set up to block
        requests to other sites. "Clear all data" wipes everything the app holds.
      </p>
    ),
  },
};
