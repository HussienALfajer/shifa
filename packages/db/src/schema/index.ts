// Drizzle schema (tables defined with drizzle-orm/pg-core); every tenant table follows
// .claude/rules/db.md. Policies, grants and triggers live in the custom migrations.

export {
  ANNOUNCEMENT_LEVELS,
  ANNOUNCEMENT_TARGETS,
  announcement,
  announcementDismissal,
  announcementTarget,
} from './announcements.ts';
export {
  APPOINTMENT_APPROVALS,
  APPOINTMENT_EVENT_KINDS,
  APPOINTMENT_SOURCES,
  APPOINTMENT_STATUSES,
  appointment,
  appointmentEvent,
  appointmentQueueCounter,
  type CancelledByKind,
  type CancelReasonKey,
  DECLINE_REASONS,
  type DeclineReasonKey,
  memberDevice,
} from './appointments.ts';
export { auditEvent } from './audit.ts';
export {
  BILLING_CURRENCIES,
  type BillingCurrency,
  billingBaseChange,
  billingSetup,
  currencySetting,
  expenseCategory,
} from './billing.ts';
export { commissionRule, LAB_MODES } from './billing-commission.ts';
export {
  CREDIT_GAINS,
  CREDIT_SOURCES,
  CREDIT_SPENDS,
  type CreditSource,
  patientCreditEntry,
} from './billing-credit.ts';
export {
  BILLING_COMMAND_KINDS,
  billingCommand,
  INVOICE_STATES,
  type InvoiceStateName,
  invoice,
  invoiceCounter,
  invoiceLine,
  invoiceLineDoctor,
} from './billing-invoices.ts';
export { cashMovementPhoto } from './billing-photos.ts';
export { installment, installmentPlan } from './billing-plans.ts';
export { exchangeRate } from './billing-rates.ts';
export {
  invoiceReduction,
  invoiceReductionLine,
  paymentAllocation,
  RECEIPT_KINDS,
  REFUND_REASON_CODES,
  receipt,
  receiptCounter,
  receiptInvoice,
  receiptLine,
  receiptPrint,
} from './billing-receipts.ts';
export {
  SERVICE_CHANGE_KINDS,
  type ServiceChangeKind,
  service,
  serviceBranchPrice,
  servicePriceEvent,
} from './billing-services.ts';
export {
  CASH_MOVEMENT_KINDS,
  CASH_SESSION_STATES,
  type CashMovementKindName,
  type CashSessionStateName,
  type CountedNotes,
  cashMovement,
  cashSession,
  cashSessionCurrency,
} from './billing-sessions.ts';
export {
  CLINICAL_COMMAND_KINDS,
  type ClinicalCommandKind,
  type ClinicalCommandResult,
  clinicalCommand,
  type KeptToothCharge,
  VISIT_STATES,
  type VisitStateName,
  visit,
  visitFollowUp,
  visitSection,
  visitSectionRevision,
} from './clinical.ts';
export {
  ATTACHMENT_TYPES,
  type AttachmentTypeName,
  attachment,
  HIDE_REASONS,
  type HideReasonName,
} from './clinical-attachments.ts';
export {
  BUNDLE_FOLLOW_UPS,
  type BundleFollowUpName,
  planBundle,
  planBundleApplication,
} from './clinical-bundles.ts';
export {
  type CertaintyName,
  chartProblem,
  type DiagnosisKindName,
  type DiagnosisStatusName,
  doctorDiagnosisFavourite,
  type LateralityName,
  visitDiagnosis,
  visitDiagnosisRevision,
} from './clinical-diagnoses.ts';
export { documentPdf, documentPrint, type PrintMarkName } from './clinical-document-copies.ts';
export {
  type CancelReasonName,
  clinicalDocument,
  type DocumentKindName,
  type DocumentStateName,
  documentCounter,
} from './clinical-documents.ts';
export { clinicDrug, type DrugSourceName, doctorDrugFavourite } from './clinical-drugs.ts';
export {
  FOLLOW_UP_INTERVALS,
  type FollowUpIntervalName,
  visitFollowUpPlan,
} from './clinical-follow-ups.ts';
export {
  HISTORY_ITEM_TYPES,
  HISTORY_SOURCES,
  type HistoryItemFields,
  type HistoryItemTypeName,
  type HistorySourceName,
  historyItem,
  historyItemRevision,
  historyReview,
} from './clinical-history.ts';
export {
  CLINICAL_LISTS,
  type ClinicalListActionName,
  type ClinicalListName,
  clinicalListChange,
  clinicalListReview,
} from './clinical-lists.ts';
export { doctorHiddenPhrase, doctorPhrase } from './clinical-phrases.ts';
export {
  type PrescriptionStateName,
  prescription,
  prescriptionLine,
  prescriptionTemplate,
} from './clinical-prescriptions.ts';
export * from './clinical-releases.ts';
export {
  REPORT_KINDS,
  REPORT_STATES,
  type ReportKindName,
  type ReportStateName,
  reportDraft,
} from './clinical-reports.ts';
export {
  type AddendumReasonName,
  type ObservedName,
  visitAddendum,
  visitAddendumNotice,
  visitCondition,
  visitObservation,
  visitService,
} from './clinical-signing.ts';
export * from './clinical-teeth.ts';
export {
  type BmiCategoryName,
  clinicalSetup,
  type RangeVital,
  type VitalAgeBand,
  type VitalMarkName,
  vitalRange,
  vitalSet,
  vitalSetRevision,
} from './clinical-vitals.ts';
export * from './dental-charges.ts';
export * from './dental-plan-desk.ts';
export * from './dental-plans.ts';
export {
  ADDON_MODES,
  type AddonMode,
  addon,
  type EntitlementValue,
  OVERRIDE_EVENT_KINDS,
  type OverrideEventKind,
  type OverrideState,
  plan,
  planFeature,
  tenantAddon,
  tenantOverride,
  tenantOverrideEvent,
} from './entitlements.ts';
export * from './exports.ts';
export {
  FILE_PURPOSES,
  FILE_TYPES,
  type FilePurposeName,
  type FileTypeName,
  type StoredPurposeName,
  type StoredTypeName,
  storedFile,
  tenantStorage,
  UPLOAD_STATES,
  type UploadStateName,
  uploadSession,
  XLSX_TYPE,
} from './files.ts';
export { FLAG_MODES, type FlagMode, featureFlag, featureFlagTenant } from './flags.ts';
export {
  AUTH_THROTTLE_KINDS,
  account,
  authThrottle,
  platformAdmin,
  session,
  twoFactor,
  user,
  verification,
} from './identity.ts';
export * from './message-replies.ts';
export * from './messages.ts';
export {
  messagingDaily,
  messagingStop,
  OPT_IN_STATES,
  type OptInState,
  verifiedPhone,
  WHATSAPP_CAUSES,
  WHATSAPP_STATUSES,
  WHATSAPP_TEST_STATES,
  type WhatsAppCause,
  type WhatsAppStatus,
  type WhatsAppTestState,
  whatsappOptIn,
  whatsappRiskAcceptance,
  whatsappSeen,
  whatsappSession,
  whatsappTest,
} from './messaging.ts';
export * from './messaging-platform.ts';
export {
  billingDeviceCounter,
  OFFLINE_CHANGE_ENTITIES,
  OFFLINE_COMMAND_TYPES,
  OFFLINE_OUTCOMES,
  type OfflineStoredResult,
  offlineChange,
  offlineCommand,
  offlineCounter,
  patientDuplicateFlag,
} from './offline.ts';
export * from './online-booking.ts';
export * from './patient-accounts.ts';
export * from './patient-app.ts';
export * from './patient-app-clinic.ts';
export {
  PATIENT_FIELD_ROLES,
  PATIENT_FIELD_STATES,
  PATIENT_FIELD_TYPES,
  patientField,
  patientFieldOption,
  patientFieldValue,
  type StoredFieldRules,
} from './patient-fields.ts';
export {
  PATIENT_RELATIONS,
  PATIENT_SEXES,
  PATIENT_STATES,
  patient,
  patientFileCounter,
  patientNameToken,
  patientTreatingDoctor,
} from './patients.ts';
export { area, city } from './places.ts';
export {
  TENANT_STATUSES,
  TENANT_TYPES,
  type TenantStatus,
  type TenantType,
  tenant,
} from './platform.ts';
export {
  branchBranding,
  clinicBranding,
  DOCTOR_TITLES,
  type DoctorTitleName,
  doctorPrintProfile,
  LICENCE_KINDS,
  type LicenceKindName,
  LOGO_PLACES,
  type LogoPlaceName,
  PRINT_HEADERS,
  PRINT_KINDS,
  PRINT_PAPERS,
  PRINT_TEXT_SIZES,
  type PrintHeaderName,
  type PrintKindName,
  type PrintPaperName,
  type PrintTextSizeName,
  printLayout,
  SIGNING_CHOICES,
  type SigningChoiceName,
} from './print.ts';
export * from './public-directory.ts';
export * from './public-page.ts';
export * from './public-search.ts';
export {
  EMERGENCY_REASONS,
  NIL_ANCHOR,
  NO_SHOW_BY,
  QUEUE_COMMAND_KINDS,
  queueCommand,
  queueEntry,
  queueOccurrence,
  WALK_IN_RULES,
} from './queue.ts';
export {
  QUEUE_CALL_KINDS,
  QUEUE_CALL_VOICE,
  QUEUE_DELAY_KINDS,
  QUEUE_DELAY_REASONS,
  queueCall,
  queueDelay,
  queueDoctorRoom,
} from './queue-calls.ts';
export {
  queueScreen,
  SCREEN_DEVICE_KINDS,
  SCREEN_SHOW_BY,
  screenPairing,
} from './queue-screens.ts';
export { queueSetting } from './queue-settings.ts';
export { queueTicketToken, TICKET_TOKEN_ORIGINS } from './queue-tickets.ts';
export {
  CALL_RESULT_REASONS,
  CALL_RESULTS,
  queueCallResult,
  queueVoice,
  queueVoiceRoom,
  queueVoiceScreen,
  SOUND_REPORTS,
  type StoredVoicePeriod,
} from './queue-voice.ts';
export { realtimeOutbox } from './realtime.ts';
export { type ReportFileStateName, reportFile } from './report-files.ts';
export * from './reports.ts';
export {
  CLOSURE_REASONS,
  EXCEPTION_KINDS,
  LEAVE_REASONS,
  SHIFT_MODES,
  schedule,
  scheduleException,
  scheduleShift,
  scheduleWeek,
} from './schedules.ts';
export {
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  BOOKING_COLOURS,
  ROOM_KINDS,
  room,
} from './scheduling.ts';
export {
  PLATFORM_SETTING_SCOPES,
  type PlatformSettingScope,
  platformSettingValue,
  type StoredSettingValue,
  settingValue,
  TENANT_SETTING_SCOPES,
  type TenantSettingScope,
} from './settings.ts';
export * from './statements.ts';
export {
  SUPPORT_END_REASONS,
  SUPPORT_MINUTES,
  type SupportEndReason,
  type SupportMinutes,
  supportAccessGrant,
} from './support.ts';
export {
  branch,
  deploymentRoute,
  MEMBERSHIP_STATUSES,
  membership,
  organization,
  permissionOverride,
  ROLES,
  type Role,
  roleAssignment,
  SETUP_LINK_PURPOSES,
  setupLink,
} from './tenancy.ts';
export { usageDaily } from './usage.ts';
export * from './voice.ts';
