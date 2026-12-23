// The clinical paths of the production OpenAPI document (openapi.test.ts), kept apart for the
// file-length limit. Sorted as in the document.
export const CLINICAL_PATHS = [
  '/clinical/diagnoses/search',
  '/clinical/diagnoses/start',
  '/clinical/history/{id}',
  '/clinical/history/{id}/confirm',
  '/clinical/history/{id}/end',
  '/clinical/history/{id}/revisions',
  '/clinical/lists/allergens',
  '/clinical/patients/{id}/alerts',
  '/clinical/patients/{id}/history',
  '/clinical/patients/{id}/history/no-known-allergy',
  '/clinical/patients/{id}/history/reviewed',
  '/clinical/patients/{id}/summary',
  '/clinical/patients/{id}/timeline',
  '/clinical/problems/{id}/resolve',
  '/clinical/settings',
  '/clinical/settings/accept-platform-version',
  '/clinical/settings/changes',
  '/clinical/visits',
  '/clinical/visits/by-appointment/{appointmentId}',
  '/clinical/visits/{id}',
  '/clinical/visits/{id}/brief',
  '/clinical/visits/{id}/diagnoses',
  '/clinical/visits/{id}/diagnoses/{diagnosisId}',
  '/clinical/visits/{id}/note',
  '/clinical/vitals',
  '/clinical/vitals/context',
  '/clinical/vitals/{id}',
];

/** A doctor's favourite diagnoses (A-07-04). */
export const FAVOURITE_PATHS = ['/me/diagnosis-favourites', '/me/diagnosis-favourites/{code}'];

/** The super admin's clinical lists (A-07-04). */
export const CLINICAL_LIST_PATHS = [
  '/platform/clinical-lists',
  '/platform/clinical-lists/{key}/hide',
  '/platform/clinical-lists/{key}/versions',
  '/platform/clinical-lists/{key}/versions/{version}/diff',
  '/platform/clinical-lists/{key}/versions/{version}/enable',
  '/platform/clinical-lists/{key}/versions/{version}/items',
  '/platform/clinical-lists/{key}/versions/{version}/review',
];
