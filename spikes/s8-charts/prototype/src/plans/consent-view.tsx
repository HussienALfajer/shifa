// A consent that is kept: the paper as it was read and signed, and what may still happen to it.
import { Badge, Button, DocumentPreview } from '@shifa/ui';
import { useState } from 'react';
import { Box, Pairs } from './ask.tsx';
import { ConsentPaper, NUMBER } from './consent-paper.tsx';
import { Crumbs, Line, openCase, PatientHead } from './frame.tsx';
import { DOCTOR } from './model.ts';

const VIEW = {
  signed: ['موقّعة', 'success'],
  paper: ['موقّعة على الورق', 'success'],
  withdrawn: ['سُحبت الموافقة', 'danger'],
  cancelled: ['ملغاة', 'neutral'],
} as const;
export function ConsentView({ id }: { id: keyof typeof VIEW }) {
  const [sent, setSent] = useState(false);
  const [printed, setPrinted] = useState(false);
  const live = id === 'signed' || id === 'paper';
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'السجل', 'موافقة على قلع سن']} />
      <PatientHead />
      <div className="b2-plan">
        {id === 'paper' ? (
          <Box title="صورة الورقة الموقّعة">
            <div className="bc-photo" role="img" aria-label="صورة موافقة موقّعة باليد">
              <ConsentPaper state="hand" />
            </div>
          </Box>
        ) : (
          <DocumentPreview label="الموافقة الموقّعة" size="a4" wide>
            <ConsentPaper state={id} />
          </DocumentPreview>
        )}
        <Box title={`الموافقة ${NUMBER}`} end={<Badge tone={VIEW[id][1]}>{VIEW[id][0]}</Badge>}>
          <Pairs
            rows={[
              ['العلاج', 'قلع بسيط'],
              ['السن', '18'],
              ['وقّعها', 'المريض'],
              ['اليوم', '02/01/2027'],
              ['بحضور', DOCTOR],
              ...(live ? ([['تصلح حتى', '02/07/2027']] as const) : []),
            ]}
          />
          {id === 'withdrawn' ? (
            <Line icon="warning" tone="warn">
              سجّلت السحب د. سمر العلي في 10/01/2027. لا تغطي أي علاج بعد هذا اليوم.
            </Line>
          ) : null}
          {id === 'cancelled' ? (
            <Line icon="warning" tone="warn">
              ألغتها د. سمر العلي في 02/01/2027: وقّعها مريض آخر.
            </Line>
          ) : null}
          <div className="b2-acts">
            <Button
              startIcon={printed ? 'check' : 'printer'}
              onClick={() => {
                setPrinted(true);
              }}
            >
              {printed ? 'طُبعت، وعليها «نسخة»' : 'اطبع نسخة'}
            </Button>
            {live ? (
              <Button
                startIcon={sent ? 'check' : 'phone'}
                disabled={sent}
                onClick={() => {
                  setSent(true);
                }}
              >
                {sent ? 'أُرسلت إلى المريض' : 'أرسلها إلى تطبيق المريض'}
              </Button>
            ) : null}
            {live ? (
              <Button
                variant="ghost"
                onClick={() => {
                  openCase('consent-withdraw');
                }}
              >
                سحب المريض موافقته
              </Button>
            ) : null}
            {live ? (
              <Button
                variant="ghost"
                onClick={() => {
                  openCase('consent-cancel');
                }}
              >
                ألغها لخطأ فيها
              </Button>
            ) : null}
          </div>
        </Box>
      </div>
    </div>
  );
}
