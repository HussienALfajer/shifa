// A read that no person made (spec A-13 criterion 4; slice A-13-03): the server answers it and does not
// move the session's last activity, on the routes that say so (`background` in their contract). The
// menu's counts and the home page's own refresh are such reads; what a person asks for is never marked.
import { BACKGROUND_HEADER } from '@shifa/contracts';

export const BACKGROUND = { [BACKGROUND_HEADER]: '1' } as const;
