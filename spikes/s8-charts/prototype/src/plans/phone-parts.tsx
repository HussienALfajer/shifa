// Small parts of the patient's app around the plan: its frame, a message, the list of papers.
import { Icon, type IconName } from '@shifa/ui';
import type { ReactNode } from 'react';
import { DOCTOR } from './model.ts';

export const CLINIC = 'مجمع النجار الطبي';
const TABS: readonly [string, IconName][] = [
  ['الرئيسية', 'house'],
  ['مواعيدي', 'calendar'],
  ['بحث', 'magnifying-glass'],
  ['ملفي', 'file-text'],
  ['حسابي', 'user'],
];
export function Phone({
  title,
  onBack,
  big,
  foot,
  children,
}: {
  title: string;
  onBack?: (() => void) | undefined;
  big: boolean;
  /** What stays in sight above the tabs; with large text it follows the page, to hide none of it. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const size = big ? 'big' : window.innerWidth <= 330 ? 'small' : 'usual';
  return (
    <div className="pa pa-frame pb-app" data-size={size}>
      <main key={title}>
        <header className="pa-top">
          {onBack ? (
            <button type="button" aria-label="رجوع" onClick={onBack}>
              <Icon name="caret-back" />
            </button>
          ) : null}
          <h1>{title}</h1>
        </header>
        {children}
        {foot && big ? <div className="pb-foot">{foot}</div> : null}
      </main>
      <div>
        {foot && !big ? <div className="pb-foot">{foot}</div> : null}
        <nav aria-label="أقسام التطبيق">
          {TABS.map(([name, icon]) => (
            <span key={name} data-on={name === 'ملفي'}>
              <Icon name={icon} />
              {name}
            </span>
          ))}
        </nav>
      </div>
    </div>
  );
}
export function Go({
  children,
  onClick,
  soft = false,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  soft?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="pb-go" data-soft={soft} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
export function Message({
  icon,
  title,
  children,
  go,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
  go?: ReactNode;
}) {
  return (
    <div className="pa-message">
      <Icon name={icon} />
      <h3 aria-level={2}>{title}</h3>
      <p>{children}</p>
      {go}
    </div>
  );
}
export function Band({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'warning' | 'success';
}) {
  return (
    <div className="pa-band pb-band" data-tone={tone} role="status">
      {children}
    </div>
  );
}
export function Papers({
  who,
  mark,
  gone,
  onOpen,
}: {
  who: string;
  mark: string;
  gone: boolean;
  onOpen: () => void;
}) {
  const papers: readonly [IconName, string][] = [
    ['tooth', 'مخطط الأسنان'],
    ['stethoscope', 'ملخص الزيارة'],
  ];
  return (
    <>
      <div className="pa-chips">
        {['الكل', 'أنا', 'طفلي'].map((p) => (
          <span key={p} data-on={p === who}>
            {p}
          </span>
        ))}
      </div>
      <h3>الثلاثاء 29/12/2026</h3>
      <div className="pa-rows">
        {gone ? null : (
          <button type="button" onClick={onOpen}>
            <Icon name="list" />
            <span>
              <b>خطة العلاج</b>
              <small>{DOCTOR}</small>
              <small>{CLINIC}</small>
            </span>
            <em data-new={mark === 'تنتظر ردك' || undefined}>{mark}</em>
          </button>
        )}
        {papers.map(([icon, name]) => (
          <button key={name} type="button">
            <Icon name={icon} />
            <span>
              <b>{name}</b>
              <small>{DOCTOR}</small>
              <small>{CLINIC}</small>
            </span>
          </button>
        ))}
      </div>
      <p className="pa-quiet">أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.</p>
    </>
  );
}
