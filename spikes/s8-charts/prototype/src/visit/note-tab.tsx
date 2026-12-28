// What the teeth add to the visit's note: their text, the photos with their teeth, the paper that was
// issued, and what the patient sees. The rest of this screen is as it is in the product today.
import { Button, Callout } from '@shifa/ui';
import { DOCTOR } from './examples.ts';
import { Film } from './film.tsx';
import { type Mouth, TODAY } from './mouth.ts';
import { ReleaseCard } from './send.tsx';
import type { Reading } from './use-reading.ts';

export function NoteTab({
  reading,
  mouth,
  readOnly,
  signed,
  mine,
  account,
}: {
  reading: Reading;
  mouth: Mouth;
  readOnly: boolean;
  signed: boolean;
  mine: boolean;
  account: boolean;
}) {
  const { fresh, issued, show } = reading;
  const upload = (kind: 'xray' | 'photo') => {
    show({
      what: 'photo',
      fresh: true,
      photo: {
        id: mouth.photos.length + 1,
        name: kind === 'xray' ? 'صورة شعاعية' : 'صورة داخل الفم',
        kind,
        date: TODAY,
        by: DOCTOR,
        teeth: [],
      },
    });
  };
  return (
    <div className="v-note">
      <Callout title="بقية هذه الشاشة موجودة اليوم ولا تتغير">
        الشكوى والتشخيص والوصفة والخدمات كما هي في النظام الآن. هنا ما تضيفه الأسنان إليها.
      </Callout>
      <section
        className="v-panel border-border-default bg-bg-surface"
        aria-label="المعاينة والإجراء"
      >
        <header>
          <h2>المعاينة والإجراء</h2>
          {readOnly ? null : (
            <Button
              size="sm"
              disabled={fresh.length === 0}
              onClick={() => {
                show({ what: 'note' });
              }}
            >
              {fresh.length === 0
                ? 'لا جديد على الأسنان يُضاف'
                : `أضف سجلات الأسنان (${String(fresh.length)})`}
            </Button>
          )}
        </header>
        <textarea
          aria-label="المعاينة والإجراء"
          rows={5}
          readOnly={readOnly}
          placeholder={readOnly ? 'لم يُكتب شيء.' : 'اكتب ما وجدته وما فعلته'}
          value={reading.note}
          onChange={(e) => {
            reading.setNote(e.target.value);
          }}
        />
      </section>
      <section className="v-panel border-border-default bg-bg-surface" aria-label="ملفات المريض">
        <header>
          <h2>الصور والملفات</h2>
          {readOnly ? null : (
            <div className="v-acts">
              <Button
                size="sm"
                onClick={() => {
                  upload('xray');
                }}
              >
                أضف صورة شعاعية
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  upload('photo');
                }}
              >
                أضف صورة
              </Button>
            </div>
          )}
        </header>
        {mouth.photos.length === 0 ? <p>لا صور في هذا الملف.</p> : null}
        <div className="v-films">
          {mouth.photos.map((photo) => (
            <Film
              key={photo.id}
              photo={photo}
              onOpen={() => {
                show({ what: 'photo', photo, fresh: false });
              }}
            />
          ))}
        </div>
      </section>
      {issued.length > 0 ? (
        <section
          className="v-panel border-border-default bg-bg-surface"
          aria-label="الأوراق الصادرة"
        >
          <header>
            <h2>الأوراق الصادرة</h2>
          </header>
          {issued.map((paper) => (
            <div key={paper.number} className="v-acts">
              <span>{`مخطط الأسنان ${paper.number} · الفم في ${paper.day}`}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  show({ what: 'issued', paper });
                }}
              >
                عرض
              </Button>
            </div>
          ))}
        </section>
      ) : null}
      <ReleaseCard
        release={reading.release}
        changed={reading.changed}
        signed={signed}
        mine={mine}
        account={account}
        onSend={() => {
          show({ what: 'send' });
        }}
        onWithdraw={reading.withdraw}
      />
    </div>
  );
}
