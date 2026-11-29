import { useId } from 'react';

interface Props {
  disabled: boolean;
  onExport: () => void;
}

/** "Export Stake List", disabled until a vampire is staked (Req 8). */
export default function ExportButton({ disabled, onExport }: Props) {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onExport}
        disabled={disabled}
        aria-describedby={hintId}
        className="btn-primary w-full rounded-full px-5 py-2.5"
      >
        Export Stake List
      </button>
      <span id={hintId} className="text-xs text-muted">
        {disabled
          ? 'Stake a vampire to export your Stake List.'
          : 'Downloads stake-list.md to this device. Nothing is uploaded.'}
      </span>
    </div>
  );
}
