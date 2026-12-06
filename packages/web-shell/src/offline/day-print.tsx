// «طباعة قائمة اليوم» (slice A-05-16; spec A-05 criterion 22, SCH-30; I10): every doctor's list of
// the branch's day from the device's store, one A4 page each, the numbers as the device shows
// them («م17») and the line «طُبعت دون اتصال · 10:42 · قد تتغيّر الأرقام بعد المزامنة». Offered in
// the offline banner and on «العمل دون اتصال».
import { Button } from '@shifa/ui';
import { useState } from 'react';
import { type Printing, PrintSheet } from '../queue/print-sheet.tsx';
import { useQueueText } from '../queue/text.ts';
import { dayLists, offlineMarkOf } from './ticket.ts';
import { useOffline } from './use-offline.tsx';

/** The button and its print sheet; nothing before the store holds today. */
export function PrintDayButton({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const text = useQueueText();
  const { local } = useOffline();
  const [printing, setPrinting] = useState<Printing | null>(null);
  if (!local || local.day.cards.length === 0) return null;
  return (
    <>
      <Button
        variant="secondary"
        size={size}
        startIcon="printer"
        onClick={() => {
          setPrinting({ kind: 'day', lists: dayLists(local), offline: offlineMarkOf(local) });
        }}
      >
        {text('printDay')}
      </Button>
      {printing && <PrintSheet printing={printing} />}
    </>
  );
}
