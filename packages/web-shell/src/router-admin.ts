// Admin web's own pages (moved out of `router.tsx`, slice A-11a-03), each behind the signed-in guard;
// a page an app does not pass has no route. The clinic's page reads `?tab=`: `router.tsx` makes it.
import type { ReactNode } from 'react';

type ComponentType = () => ReactNode;

/** The admin pages of `ShellPages` (all optional: clinic web passes none of them). */
export interface AdminPages {
  /** The clinics list (its home), «إنشاء عيادة» and a clinic (A-01-10 checkpoint 3). */
  clinics?: ComponentType;
  createClinic?: ComponentType;
  clinic?: ComponentType;
  /** Flags, announcements, cities and areas (A-02-09). */
  flags?: ComponentType;
  announcements?: ComponentType;
  places?: ComponentType;
  /** «واتساب المنصة» (A-09-05). */
  platformMessaging?: ComponentType;
  /** «القوائم السريرية» (A-07-15). */
  clinicalLists?: ComponentType;
  /** «توثيق الأطباء»: the queue, one request, one branch's place (A-11a-03). */
  verificationQueue?: ComponentType;
  verificationReview?: ComponentType;
  placeReview?: ComponentType;
  /** «حزم الصوت» (A-10-05). */
  voicePacks?: ComponentType;
}

export function adminRoutes<R>(
  pages: AdminPages,
  route: (path: string, component: ComponentType) => R,
): R[] {
  const all: readonly (readonly [string, ComponentType | undefined])[] = [
    ['/clinics/new', pages.createClinic],
    ['/flags', pages.flags],
    ['/announcements', pages.announcements],
    ['/places', pages.places],
    ['/whatsapp', pages.platformMessaging],
    ['/clinical-lists', pages.clinicalLists],
    ['/verification', pages.verificationQueue],
    ['/verification/$id', pages.verificationReview],
    ['/verification/places/$id', pages.placeReview],
    ['/voice-packs', pages.voicePacks],
  ];
  return all.flatMap(([path, page]) => (page === undefined ? [] : [route(path, page)]));
}
