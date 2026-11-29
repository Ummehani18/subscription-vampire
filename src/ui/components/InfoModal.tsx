import { INFO, type InfoKey } from './infoContent';
import ModalShell from './ModalShell';

interface Props {
  which: InfoKey;
  /** Must be stable (useCallback). */
  onClose: () => void;
}

/** How it works, About and Privacy, each in its own dialog (see ModalShell for the behaviour). */
export default function InfoModal({ which, onClose }: Props) {
  const { title, body } = INFO[which];
  return (
    <ModalShell title={title} onClose={onClose}>
      {body}
    </ModalShell>
  );
}
