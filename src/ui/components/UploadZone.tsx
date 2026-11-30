import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ACCEPT_ATTRIBUTE } from '../../core/importFormats';
import { UPLOAD_ERROR_MESSAGES, type UploadError } from '../fileIntake';
import { HeroScene } from './art';
import PrivacyBadge from './PrivacyBadge';

interface Props {
  onFile: (file: File) => void;
  onSample: () => void;
  busy: boolean;
  error: UploadError | null;
}

/**
 * The landing page: hero, the drop zone (drag and drop, a file picker, Req 1.1, 1.2),
 * "Try with sample data" (Req 1.6) and and the hero. How it works, About and Privacy open as modals from the header.
 */
export default function UploadZone({ onFile, onSample, busy, error }: Props) {
  const inputId = useId();
  const heroId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clear the value so choosing the same file again still fires a change.
    event.target.value = '';
    if (file) onFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy) onFile(file);
  };

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby={heroId} className="hero">
        <HeroScene />
        <div className="hero-shade" />
        <div className="relative z-10 grid lg:min-h-[32rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col items-center gap-5 px-6 pb-4 pt-12 text-center max-[480px]:gap-4 max-[480px]:px-4 max-[480px]:pt-8 lg:items-start lg:justify-center lg:px-12 lg:py-14 lg:text-left">
          <h2 id={heroId} className="font-display text-5xl leading-tight text-bone max-[480px]:text-4xl sm:text-6xl xl:text-7xl">
            Find. Stake. <span className="text-blood-bright">Save.</span>
          </h2>
          <p className="max-w-sm text-lg text-bone">
            Uncover the subscriptions silently draining your bank account.
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="btn-primary inline-flex touch-manipulation items-center gap-2 rounded-full px-7 py-3"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 16V5m0 0-4 4m4-4 4 4M5 19h14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Upload Your Bank Statement
          </button>
          <button
            type="button"
            onClick={onSample}
            disabled={busy}
            className="link-arrow touch-manipulation py-2 text-sm text-bone underline underline-offset-4 hover:text-rose disabled:opacity-60"
          >
            Try with sample data
          </button>
          <div className="mt-4 flex w-full justify-center max-[480px]:mt-2 lg:mt-8">
            <PrivacyBadge />
          </div>
        </div>

        {/* Decorative characters. Below the text on small screens, so they never cover the headline or the buttons. */}
        <div className="hero-art pointer-events-none relative h-80 max-[480px]:h-52 sm:h-[26rem] lg:h-auto lg:min-h-[32rem]" aria-hidden="true">
          <span className="hero-art__glow" />
          <img
            src="/images/vampire-girl-hero.png"
            alt=""
            width={900}
            height={822}
            decoding="async"
            className="hero-art__girl absolute bottom-0 right-1/2 h-[94%] w-auto max-w-[88%] translate-x-1/2 object-contain object-bottom lg:right-4 lg:h-[86%] lg:max-w-[80%] lg:translate-x-0"
          />
          <img
            src="/images/ghost-happy-hero.png"
            alt=""
            width={640}
            height={591}
            decoding="async"
            className="hero-art__ghost absolute left-[3%] top-1 h-auto w-24 sm:w-32 lg:left-[2%] lg:top-8 lg:w-[25%] lg:max-w-[18rem]"
          />
        </div>
        </div>
      </section>

      <section aria-labelledby={`${inputId}-heading`} className="panel relative flex w-full flex-col gap-4 overflow-hidden p-5 sm:p-6 lg:p-8">
        <h2 id={`${inputId}-heading`} className="font-display text-2xl text-bone">
          Upload Your Statement
        </h2>

        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`relative z-10 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-10 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blood-bright ${
            dragging ? 'border-rose bg-surface-2' : 'border-rose/40 bg-bg/40'
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-9 w-9 text-bone" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 16V4m0 0-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" />
          </svg>
          <span className="pointer-only text-lg text-bone">Drag &amp; drop your statement here</span>
          <span className="touch-only text-lg text-bone">Tap to choose a statement</span>
          <span className="pointer-only text-sm text-bone">
            or <span className="underline underline-offset-4">click to browse</span>
          </span>
          <span id={hintId} className="text-xs text-muted">
            Supports CSV, Excel (.xlsx) and text-based PDF statements, up to 10 MB. Scanned PDFs and old .xls files are not supported.
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            onChange={handleChange}
            disabled={busy}
            aria-describedby={error ? `${hintId} ${errorId}` : hintId}
            aria-invalid={error ? true : undefined}
          />
        </label>

        {error && (
          <p id={errorId} role="alert" className="rounded-md border border-blood-bright/60 bg-surface px-4 py-3 text-blood-bright">
            {UPLOAD_ERROR_MESSAGES[error]}
          </p>
        )}

        {busy && (
          <p role="status" className="text-muted">
            Reading your statement…
          </p>
        )}

      </section>

    </div>
  );
}
