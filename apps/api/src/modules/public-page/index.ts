// Public surface of the public-page module: other code imports from here, never from its files.
export {
  approvesIn,
  type ClinicFace,
  clinicFace,
  deadlineHoursOf,
  isUnavailable,
  phoneToCall,
} from './clinic-face.ts';
export { type FoundClinic, PUBLIC_BOOKING, PublishedCopies } from './copies.service.ts';
export { type CopyBranch, type CopyDoctor, doctorSlug, type PublishedCopy } from './copy.ts';
export { DoctorIndex } from './doctor-index.ts';
export { branchOf, doctorOf, type OnlineOffer, onlineOfferOf } from './online-offer.ts';
export { freeDay, nearestOf, nearestSome, type Offer, offerOf } from './online-times.ts';
export { PRIVACY_TEXT } from './privacy-text.ts';
export { PublicSiteLimiter } from './public-limits.ts';
export { PublicPageModule } from './public-page.module.ts';
export { type Rule, takesOnline } from './rule-store.ts';
export { PublicTimes, type TypeTimes } from './times.service.ts';
