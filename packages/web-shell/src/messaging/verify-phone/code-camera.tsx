// The camera that reads the code on a patient's phone (slice A-09-06; `A09VerifyPhone` state `scan`):
// only where the browser itself can read a QR code (a tablet's Chrome); elsewhere the page keeps the
// reader and the hand. The picture stays on the screen: nothing of it is kept or sent.
import { Button } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useMessagingText } from '../text.ts';

interface Detector {
  detect: (from: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
type DetectorClass = new (options: { formats: string[] }) => Detector;

const detectorClass = (): DetectorClass | undefined =>
  (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;

/** The DOM says `mediaDevices` is always there; without https it is not. */
const cameras = (): MediaDevices | undefined => navigator.mediaDevices;

export const canScan = () => detectorClass() !== undefined && cameras() !== undefined;

const LOOK_MS = 250;
const PANE =
  'flex min-h-(--shifa-width-60) flex-col items-center justify-center gap-4 overflow-hidden rounded-control border-2 border-dashed border-border-strong bg-bg-surface-raised p-4 text-center text-data leading-body text-text-muted';

function Eye({ onCode, onFailed }: { onCode: (code: string) => void; onFailed: () => void }) {
  const text = useMessagingText();
  const video = useRef<HTMLVideoElement>(null);
  const heard = useRef({ onCode, onFailed });
  heard.current = { onCode, onFailed };
  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const Reader = detectorClass();
    const look = async (reader: Detector) => {
      const from = video.current;
      if (stopped || from === null) return;
      const found = await reader.detect(from).catch(() => []);
      // Asked again: the camera may have been closed while the picture was read.
      if (video.current === null) return;
      const code = found[0]?.rawValue;
      if (code !== undefined && code !== '') heard.current.onCode(code);
      else timer = setTimeout(() => void look(reader), LOOK_MS);
    };
    const start = async () => {
      if (Reader === undefined) throw new Error('no detector');
      const opened = await cameras()?.getUserMedia({ video: { facingMode: 'environment' } });
      if (opened === undefined) throw new Error('no camera');
      stream = opened;
      const to = video.current;
      if (stopped || to === null) {
        for (const track of opened.getTracks()) track.stop();
        return;
      }
      to.srcObject = opened;
      await to.play();
      await look(new Reader({ formats: ['qr_code'] }));
    };
    start().catch(() => {
      if (!stopped) heard.current.onFailed();
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, []);
  return (
    <video
      ref={video}
      muted
      playsInline
      aria-label={text('verifyCamera')}
      className="w-full rounded-control"
    />
  );
}

export function CodeCamera({ onCode }: { onCode: (code: string) => void }) {
  const text = useMessagingText();
  const [state, setState] = useState<'closed' | 'open' | 'failed'>('closed');
  const able = canScan();
  return (
    <div className={PANE}>
      {state === 'open' ? (
        <Eye
          onCode={(code) => {
            setState('closed');
            onCode(code);
          }}
          onFailed={() => {
            setState('failed');
          }}
        />
      ) : (
        <p className="m-0" role={state === 'failed' ? 'alert' : undefined}>
          {text(state === 'failed' ? 'verifyCameraFailed' : 'verifyReader')}
        </p>
      )}
      {able && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setState(state === 'open' ? 'closed' : 'open');
          }}
        >
          {text(state === 'open' ? 'verifyCameraClose' : 'verifyCameraOpen')}
        </Button>
      )}
    </div>
  );
}
