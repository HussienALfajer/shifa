// What the device still holds of a visit its member no longer reaches (slice A-07-16): the words, to
// be copied or deleted. A visit that opens gives them back to its note instead.
import { UnsavedText } from '../visit/notices.tsx';
import { useDevice } from './provider.tsx';

export function KeptText({ visitId }: { visitId: string }) {
  const { device, view } = useDevice();
  const draft = view.drafts.find((d) => d.id === visitId);
  if (device === null || !draft) return null;
  return (
    <UnsavedText
      view={{
        sections: draft.note.sections.map(({ linkId, text, copiedFrom, noted = [] }) => ({
          linkId,
          text,
          copiedFrom,
          beforeCopy: null,
          conflict: null,
          noted,
          unsaved: true,
        })),
      }}
      kept={{ keeps: true, discard: () => device.remove('draft', visitId) }}
    />
  );
}
