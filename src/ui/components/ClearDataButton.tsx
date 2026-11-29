interface Props {
  onClear: () => void;
}

/** "Clear all data": back to the upload screen with nothing kept (Req 9.3). */
export default function ClearDataButton({ onClear }: Props) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="clear-data self-start rounded-md px-2 py-1 font-semibold text-blood-bright underline underline-offset-4 hover:text-rose"
    >
      Clear all data
    </button>
  );
}
