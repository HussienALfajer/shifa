// The platform's core visit note (spec A-07 criterion 5; CLN-04, CLN-35), a SOAP-style note every
// doctor has. Version 1 is published: never edit it. A change adds a version after it, freezes it
// in frozen.json and leaves the notes saved under version 1 as they are.
import type { TemplateDefinition } from './definition.ts';

export const VISIT_NOTE_URL = 'shifa:core/visit-note';

export const VISIT_NOTE_V1: TemplateDefinition = {
  url: VISIT_NOTE_URL,
  version: 1,
  sections: [
    { linkId: 'chief_complaint', maxLength: 4000 },
    { linkId: 'present_illness', maxLength: 4000 },
    { linkId: 'examination', maxLength: 4000 },
    { linkId: 'assessment', maxLength: 4000 },
    { linkId: 'plan', maxLength: 4000 },
    { linkId: 'follow_up_advice', maxLength: 4000 },
  ],
};
