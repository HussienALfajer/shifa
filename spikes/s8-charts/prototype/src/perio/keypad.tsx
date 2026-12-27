import { Button } from '@shifa/ui';
import { type Field, MAX_DEPTH } from './model.ts';

export function Keypad({
  field,
  tens,
  minus,
  onDigit,
  onTens,
  onMinus,
  onBack,
}: {
  field: Field;
  tens: boolean;
  minus: boolean;
  onDigit: (digit: number) => void;
  onTens: () => void;
  onMinus: () => void;
  onBack: () => void;
}) {
  return (
    <div dir="ltr" className="perio-keypad">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
        <Button
          key={d}
          size="lg"
          disabled={tens && d > MAX_DEPTH - 10}
          onClick={() => {
            onDigit(d);
          }}
        >
          {tens ? String(10 + d) : minus && d > 0 ? `−${String(d)}` : String(d)}
        </Button>
      ))}
      {field === 'depth' ? (
        <Button
          size="lg"
          variant={tens ? 'primary' : 'secondary'}
          aria-pressed={tens}
          onClick={onTens}
        >
          <span dir="ltr">10+</span>
        </Button>
      ) : (
        <Button
          size="lg"
          variant={minus ? 'primary' : 'secondary'}
          aria-pressed={minus}
          aria-label="اللثة تغطّي التاج، قيمة سالبة"
          onClick={onMinus}
        >
          −
        </Button>
      )}
      <Button size="lg" onClick={onBack}>
        مسح
      </Button>
    </div>
  );
}
