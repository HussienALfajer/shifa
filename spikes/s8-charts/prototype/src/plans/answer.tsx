// What the patient accepts, recorded at the clinic: by treatment, then signed or said.
import {
  Button,
  Callout,
  Checkbox,
  Input,
  Radio,
  RadioGroup,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { Ask } from './ask.tsx';
import { Line } from './frame.tsx';
import { type Item, money, net, PHASES } from './model.ts';
import { SignPad } from './sign-pad.tsx';
import { Sums } from './totals.tsx';

/** One treatment, or the choices of one place. */
const groupsOf = (items: readonly Item[]) =>
  items.reduce<Item[][]>((all, i) => {
    const with_ = i.choice ? all.find((g) => g[0]?.choice === i.choice) : undefined;
    if (with_) with_.push(i);
    else all.push([i]);
    return all;
  }, []);

export function AnswerDialog({
  items,
  minor = false,
  until,
  onSave,
  onClose,
}: {
  items: readonly Item[];
  /** A patient under 18: a guardian answers. */
  minor?: boolean;
  until: string;
  /** `refuse`: what was not taken is refused; otherwise it still waits. */
  onSave: (taken: readonly string[], refuse: boolean) => void;
  onClose: () => void;
}) {
  const open = items.filter((i) => i.state === 'offered');
  const [taken, setTaken] = useState<readonly string[]>([]);
  const [rest, setRest] = useState('waits');
  const [how, setHow] = useState('sign');
  const [signed, setSigned] = useState(false);
  const [who, setWho] = useState('');
  const [kin, setKin] = useState<string | null>(null);
  /** A signature stands for what was on the screen: a change asks for it again. */
  const change = (next: readonly string[]) => {
    setTaken(next);
    setSigned(false);
  };
  const groups = groupsOf(open);
  const whole = (of: readonly Item[][]) =>
    of.flatMap((g) => (g.find((i) => i.recommended) ?? g[0])?.id ?? []);
  const without = (of: readonly Item[][]) =>
    taken.filter((t) => !of.some((g) => g.some((i) => i.id === t)));
  const left = groups.filter((g) => !g.some((i) => taken.includes(i.id)));
  const refuses = left.length > 0 && rest === 'no';
  const ready =
    (taken.length > 0 || refuses) &&
    (how === 'said' || signed || taken.length === 0) &&
    (!minor || (who.trim() !== '' && kin !== null));
  const phase = (name: string, p: number): ReactNode => {
    const of = groups.filter((g) => g[0]?.phase === p);
    if (of.length === 0) return null;
    const all = of.every((g) => g.some((i) => taken.includes(i.id)));
    return (
      <section key={name} aria-label={name}>
        <div className="b2-between">
          <h3>{name}</h3>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              change([...without(of), ...(all ? [] : whole(of))]);
            }}
          >
            {all ? 'أزل المرحلة' : 'المرحلة كلها'}
          </Button>
        </div>
        {of.map((g) => {
          const [one] = g;
          if (!one) return null;
          if (g.length === 1)
            return (
              <div key={one.id} className="b2-between">
                <Checkbox
                  checked={taken.includes(one.id)}
                  onCheckedChange={(on) => {
                    change(on ? [...taken, one.id] : taken.filter((t) => t !== one.id));
                  }}
                >
                  {`${one.name}، ${one.at}`}
                </Checkbox>
                <bdi>{money(net(one), one.cur)}</bdi>
              </div>
            );
          return (
            <RadioGroup
              key={one.choice}
              label="يختار واحدًا من هذه"
              value={g.find((i) => taken.includes(i.id))?.id ?? 'none'}
              onValueChange={(v) => {
                change([...without([g]), ...(v === 'none' ? [] : [v])]);
              }}
            >
              {g.map((i) => (
                <Radio key={i.id} value={i.id}>
                  {`${i.name}، ${i.at}: ${money(net(i), i.cur)}${i.recommended ? ' (المقترح)' : ''}`}
                </Radio>
              ))}
              <Radio value="none">لم يختر</Radio>
            </RadioGroup>
          );
        })}
      </section>
    );
  };
  return (
    <Ask
      title="رد المريض على العرض"
      text="علّم ما يقبله المريض."
      wide
      ok={
        taken.length > 0
          ? `سجّل القبول (${String(taken.length)})`
          : refuses
            ? 'سجّل الرفض'
            : 'علّم ما يقبله'
      }
      off={!ready}
      onOk={() => {
        onSave(taken, refuses);
      }}
      onClose={onClose}
    >
      <div>
        <Button
          size="sm"
          onClick={() => {
            change(whole(groups));
          }}
        >
          قبل الخطة كلها
        </Button>
      </div>
      {PHASES.map(phase)}
      {taken.length > 0 ? (
        <Callout title="ما يقبله المريض">
          <Sums
            items={open
              .filter((i) => taken.includes(i.id))
              .map((i) => ({ ...i, state: 'accepted' as const }))}
            big={false}
          />
        </Callout>
      ) : null}
      {left.length > 0 ? (
        <RadioGroup
          label={taken.length === 0 ? 'لم يُعلَّم شيء بعد' : `وما لم يقبله (${String(left.length)})؟`}
          value={rest}
          onValueChange={setRest}
        >
          <Radio value="waits">{`يفكّر فيه: يبقى معروضًا حتى ${until}`}</Radio>
          <Radio value="no">{taken.length === 0 ? 'رفض الخطة كلها' : 'رفضه'}</Radio>
        </RadioGroup>
      ) : null}
      {minor ? (
        <div className="b2-pair">
          <Input label="اسم ولي الأمر" value={who} onValueChange={setWho} required />
          <Select
            label="صلته بالمريض"
            required
            items={['الأب', 'الأم', 'وصي'].map((v) => ({ value: v, label: v }))}
            value={kin}
            onValueChange={setKin}
          />
        </div>
      ) : null}
      {taken.length > 0 ? (
        <>
          <SegmentedControl
            aria-label="كيف أكّد"
            items={[
              { value: 'sign', label: 'يوقّع على الشاشة' },
              { value: 'said', label: 'أكّد شفهيًا' },
            ]}
            value={how}
            onValueChange={setHow}
          />
          {how === 'sign' ? (
            <SignPad
              key={taken.join(' ')}
              label={minor ? 'توقيع ولي الأمر' : 'توقيع المريض'}
              onSigned={setSigned}
            />
          ) : (
            <Line icon="user">يُحفظ أنك سمعت تأكيده، باسمك والوقت.</Line>
          )}
        </>
      ) : null}
      <Line icon="info">
        القبول للخطة وأسعارها. الموافقة الطبية على القلع والزرع توقَّع وحدها قبل العلاج.
      </Line>
    </Ask>
  );
}
