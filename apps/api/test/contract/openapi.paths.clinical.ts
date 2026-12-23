// The clinical paths of the production OpenAPI document (openapi.test.ts), kept apart for the
// file-length limit. Sorted as in the document.
export const CLINICAL_PATHS = [
  '/clinical/attachments/{id}',
  '/clinical/attachments/{id}/hide',
  '/clinical/attachments/{id}/link',
  '/clinical/attachments/{id}/restore',
  '/clinical/attachments/{id}/thumbnail',
  '/clinical/diagnoses/search',
  '/clinical/diagnoses/start',
  '/clinical/history/{id}',
  '/clinical/history/{id}/confirm',
  '/clinical/history/{id}/end',
  '/clinical/history/{id}/revisions',
  '/clinical/lists/allergens',
  '/clinical/patients/{id}/alerts',
  '/clinical/patients/{id}/attach-context',
  '/clinical/patients/{id}/attachments',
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
  '/clinical/visits/delete-empty',
  '/clinical/visits/unsigned',
  '/clinical/visits/unsigned/by-doctor',
  '/clinical/visits/{id}',
  '/clinical/visits/{id}/addenda',
  '/clinical/visits/{id}/brief',
  '/clinical/visits/{id}/diagnoses',
  '/clinical/visits/{id}/diagnoses/{diagnosisId}',
  '/clinical/visits/{id}/note',
  '/clinical/visits/{id}/previous-section/{linkId}',
  '/clinical/visits/{id}/services',
  '/clinical/visits/{id}/services/choices',
  '/clinical/visits/{id}/services/{invoiceLineId}',
  '/clinical/visits/{id}/sign',
  '/clinical/vitals',
  '/clinical/vitals/context',
  '/clinical/vitals/{id}',
];

/** Files and their upload (A-07-08). */
export const FILE_PATHS = [
  '/files/content/{token}',
  '/files/uploads',
  '/files/uploads/{uploadId}',
  '/files/uploads/{uploadId}/chunks/{offset}',
  '/files/uploads/{uploadId}/commit',
];

/** A doctor's favourite diagnoses (A-07-04) and own phrases (A-07-06). */
export const FAVOURITE_PATHS = [
  '/me/diagnosis-favourites',
  '/me/diagnosis-favourites/{code}',
  '/me/phrases',
  '/me/phrases/order',
  '/me/phrases/platform/{phraseId}/hidden',
  '/me/phrases/{id}',
  '/me/phrases/{id}/restore',
  '/me/phrases/{id}/used',
];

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
