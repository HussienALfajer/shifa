// The papers of the mouth that were issued: each is kept as it was, and can be opened again.
import { Button } from '@shifa/ui';
import type { Reading } from './use-reading.ts';

export function Papers({ reading }: { reading: Reading }) {
  if (reading.issued.length === 0) return null;
  return (
    <section className="v-panel border-border-default bg-bg-surface" aria-label="الأوراق الصادرة">
      <header>
        <h2>الأوراق الصادرة</h2>
      </header>
      {reading.issued.map((paper) => (
        <div key={paper.number} className="v-acts">
          <span>{`مخطط الأسنان ${paper.number} · الفم في ${paper.day}`}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              reading.show({ what: 'issued', paper });
            }}
          >
            عرض
          </Button>
        </div>
      ))}
    </section>
  );
}
