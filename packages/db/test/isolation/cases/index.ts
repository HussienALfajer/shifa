// Every tenant table's isolation case (0.2-06b). Add one file per tenant table next to this
// index (see /rls-policy) and list it here; the coverage test fails until you do.

import type { IsolationCase } from '../define.ts';
import { announcementTargetCase, usageDailyCase } from './announcements.ts';
import {
  appointmentCase,
  appointmentEventCase,
  appointmentQueueCounterCase,
} from './appointments.ts';
import { attachmentCase, cashMovementPhotoCase } from './attachments.ts';
import { auditEventCase } from './audit-event.ts';
import {
  billingBaseChangeCase,
  billingSetupCase,
  currencySettingCase,
  expenseCategoryCase,
} from './billing.ts';
import { billingDeviceCounterCase } from './billing-device-counter.ts';
import { branchCase } from './branch.ts';
import { cashMovementCase, cashSessionCase, cashSessionCurrencyCase } from './cash-session.ts';
import {
  commissionRuleCase,
  installmentCase,
  installmentPlanCase,
  patientCreditEntryCase,
} from './credit-plans.ts';
import {
  dentalChargeCase,
  dentalDoneCase,
  dentalDoneRecordCase,
  dentalReviewCase,
  invoiceLineDoctorCase,
  invoiceReductionCase,
  invoiceReductionLineCase,
} from './dental-charges.ts';
import {
  consentTextCase,
  dentalConsentCase,
  dentalConsentItemCase,
  dentalDoneConsentCase,
} from './dental-consents.ts';
import { dentalAppAnswerCase, dentalItemBookingCase } from './dental-plan-desk.ts';
import {
  dentalAnswerCase,
  dentalAnswerItemCase,
  dentalOfferCase,
  dentalOfferItemCase,
  dentalPlanCase,
  dentalPlanItemCase,
} from './dental-plans.ts';
import { deploymentRouteCase } from './deployment-route.ts';
import {
  chartProblemCase,
  doctorDiagnosisFavouriteCase,
  visitDiagnosisCase,
  visitDiagnosisRevisionCase,
} from './diagnoses.ts';
import { documentPdfCase, documentPrintCase } from './document-copies.ts';
import { clinicDrugCase, doctorDrugFavouriteCase } from './drugs.ts';
import { tenantAddonCase, tenantOverrideCase, tenantOverrideEventCase } from './entitlements.ts';
import { exchangeRateCase } from './exchange-rate.ts';
import { clinicExportCase, clinicExportPartCase } from './exports.ts';
import { featureFlagTenantCase } from './feature-flags.ts';
import { storedFileCase, tenantStorageCase, uploadSessionCase } from './files.ts';
import { historyItemCase, historyItemRevisionCase, historyReviewCase } from './history.ts';
import { installmentCallCase } from './installment-call.ts';
import { billingCommandCase, invoiceCase, invoiceCounterCase, invoiceLineCase } from './invoice.ts';
import { membershipCase } from './membership.ts';
import { messageReplyCase, noticeCase, noticeReadCase } from './message-replies.ts';
import {
  messageAttemptCase,
  messageCase,
  messageEventCase,
  messageTaskCase,
  messageWordingSetCase,
  visitFollowUpPlanCase,
} from './messages.ts';
import {
  messagingDailyCase,
  messagingStopCase,
  verifiedPhoneCase,
  whatsappOptInCase,
  whatsappRiskAcceptanceCase,
  whatsappSeenCase,
  whatsappSessionCase,
  whatsappTestCase,
} from './messaging.ts';
import { offlineChangeCase, offlineCounterCase } from './offline.ts';
import { offlineCommandCase, patientDuplicateFlagCase } from './offline-commands.ts';
import { chartLinkCase, onlineBookingCase, onlineChartCase } from './online-booking.ts';
import { organizationCase } from './organization.ts';
import {
  appNewsCase,
  chartLinkAttemptCase,
  healthSharingCase,
  releaseOpeningCase,
  turnAlertCase,
} from './patient-app.ts';
import { patientFieldValueCase } from './patient-field-values.ts';
import { patientFieldCase, patientFieldOptionCase } from './patient-fields.ts';
import {
  patientCase,
  patientFileCounterCase,
  patientNameTokenCase,
  patientTreatingDoctorCase,
} from './patients.ts';
import { permissionOverrideCase } from './permission-override.ts';
import {
  clinicalDocumentCase,
  documentCounterCase,
  prescriptionCase,
  prescriptionLineCase,
  prescriptionTemplateCase,
} from './prescriptions.ts';
import {
  branchBrandingCase,
  clinicBrandingCase,
  doctorPrintProfileCase,
  printLayoutCase,
} from './print.ts';
import {
  branchPlaceCheckCase,
  doctorListingCase,
  onlineRuleCase,
  publicPageCase,
  publicVisitDailyCase,
} from './public-page.ts';
import {
  memberDeviceCase,
  queueCommandCase,
  queueEntryCase,
  queueOccurrenceCase,
} from './queue.ts';
import { queueCallCase, queueDelayCase, queueDoctorRoomCase } from './queue-calls.ts';
import { queueScreenCase } from './queue-screens.ts';
import { queueSettingCase } from './queue-settings.ts';
import { queueTicketTokenCase } from './queue-tickets.ts';
import {
  queueCallResultCase,
  queueVoiceCase,
  queueVoiceRoomCase,
  queueVoiceScreenCase,
} from './queue-voice.ts';
import { realtimeOutboxCase } from './realtime-outbox.ts';
import {
  paymentAllocationCase,
  receiptCase,
  receiptCounterCase,
  receiptInvoiceCase,
  receiptLineCase,
  receiptPrintCase,
} from './receipt.ts';
import { patientAppSetupCase, patientReleaseCase, patientReleaseVersionCase } from './releases.ts';
import { planBundleApplicationCase, planBundleCase, reportDraftCase } from './reports.ts';
import { roleAssignmentCase } from './role-assignment.ts';
import {
  scheduleCase,
  scheduleExceptionCase,
  scheduleShiftCase,
  scheduleWeekCase,
} from './schedules.ts';
import {
  appointmentTypeCase,
  appointmentTypeDoctorCase,
  appointmentTypeRoomCase,
  roomCase,
} from './scheduling.ts';
import { serviceBranchPriceCase, serviceCase, servicePriceEventCase } from './service.ts';
import { settingValueCase } from './setting-value.ts';
import { setupLinkCase } from './setup-link.ts';
import {
  visitAddendumCase,
  visitAddendumNoticeCase,
  visitConditionCase,
  visitObservationCase,
  visitServiceCase,
} from './signing.ts';
import {
  doctorPayoutCase,
  doctorStatementCase,
  doctorStatementLineCase,
  reportFileCase,
} from './statements.ts';
import { supportAccessGrantCase } from './support-access-grant.ts';
import { dentalFavouriteCase, toothEventCase, toothMergeCase } from './teeth.ts';
import {
  clinicalCommandCase,
  visitCase,
  visitFollowUpCase,
  visitSectionCase,
  visitSectionRevisionCase,
} from './visit.ts';
import { clinicalSetupCase, vitalRangeCase, vitalSetCase, vitalSetRevisionCase } from './vitals.ts';

export const ISOLATION_CASES: readonly IsolationCase[] = [
  organizationCase,
  deploymentRouteCase,
  branchCase,
  membershipCase,
  roleAssignmentCase,
  permissionOverrideCase,
  setupLinkCase,
  auditEventCase,
  tenantAddonCase,
  tenantOverrideCase,
  tenantOverrideEventCase,
  featureFlagTenantCase,
  settingValueCase,
  supportAccessGrantCase,
  announcementTargetCase,
  usageDailyCase,
  patientCase,
  patientFileCounterCase,
  patientNameTokenCase,
  patientTreatingDoctorCase,
  patientFieldCase,
  patientFieldOptionCase,
  patientFieldValueCase,
  roomCase,
  appointmentTypeCase,
  appointmentTypeDoctorCase,
  appointmentTypeRoomCase,
  scheduleCase,
  scheduleWeekCase,
  scheduleShiftCase,
  scheduleExceptionCase,
  appointmentCase,
  appointmentEventCase,
  appointmentQueueCounterCase,
  memberDeviceCase,
  queueOccurrenceCase,
  queueEntryCase,
  queueCommandCase,
  queueSettingCase,
  queueCallCase,
  queueDelayCase,
  queueDoctorRoomCase,
  realtimeOutboxCase,
  queueScreenCase,
  queueTicketTokenCase,
  queueVoiceCase,
  queueVoiceRoomCase,
  queueVoiceScreenCase,
  queueCallResultCase,
  offlineCounterCase,
  offlineChangeCase,
  offlineCommandCase,
  patientDuplicateFlagCase,
  billingSetupCase,
  currencySettingCase,
  expenseCategoryCase,
  billingBaseChangeCase,
  exchangeRateCase,
  serviceCase,
  serviceBranchPriceCase,
  servicePriceEventCase,
  invoiceCase,
  invoiceLineCase,
  invoiceCounterCase,
  billingCommandCase,
  billingDeviceCounterCase,
  cashSessionCase,
  cashSessionCurrencyCase,
  cashMovementCase,
  receiptCase,
  receiptLineCase,
  receiptInvoiceCase,
  paymentAllocationCase,
  receiptPrintCase,
  receiptCounterCase,
  patientCreditEntryCase,
  installmentPlanCase,
  installmentCase,
  commissionRuleCase,
  installmentCallCase,
  doctorStatementCase,
  doctorStatementLineCase,
  doctorPayoutCase,
  reportFileCase,
  clinicExportCase,
  clinicExportPartCase,
  visitCase,
  visitSectionCase,
  visitSectionRevisionCase,
  visitFollowUpCase,
  clinicalCommandCase,
  vitalSetCase,
  vitalSetRevisionCase,
  vitalRangeCase,
  clinicalSetupCase,
  visitDiagnosisCase,
  visitDiagnosisRevisionCase,
  chartProblemCase,
  doctorDiagnosisFavouriteCase,
  clinicDrugCase,
  doctorDrugFavouriteCase,
  clinicBrandingCase,
  branchBrandingCase,
  printLayoutCase,
  doctorPrintProfileCase,
  prescriptionCase,
  prescriptionLineCase,
  prescriptionTemplateCase,
  clinicalDocumentCase,
  documentCounterCase,
  documentPdfCase,
  documentPrintCase,
  reportDraftCase,
  planBundleCase,
  planBundleApplicationCase,
  historyItemCase,
  historyItemRevisionCase,
  historyReviewCase,
  visitServiceCase,
  visitObservationCase,
  visitConditionCase,
  visitAddendumCase,
  visitAddendumNoticeCase,
  toothEventCase,
  toothMergeCase,
  dentalFavouriteCase,
  tenantStorageCase,
  uploadSessionCase,
  storedFileCase,
  attachmentCase,
  cashMovementPhotoCase,
  patientReleaseCase,
  patientReleaseVersionCase,
  patientAppSetupCase,
  publicPageCase,
  doctorListingCase,
  onlineRuleCase,
  publicVisitDailyCase,
  branchPlaceCheckCase,
  whatsappSessionCase,
  whatsappRiskAcceptanceCase,
  whatsappOptInCase,
  verifiedPhoneCase,
  whatsappTestCase,
  whatsappSeenCase,
  messagingDailyCase,
  messagingStopCase,
  messageEventCase,
  messageWordingSetCase,
  messageCase,
  messageAttemptCase,
  messageTaskCase,
  messageReplyCase,
  noticeCase,
  noticeReadCase,
  visitFollowUpPlanCase,
  onlineBookingCase,
  chartLinkCase,
  onlineChartCase,
  chartLinkAttemptCase,
  healthSharingCase,
  turnAlertCase,
  releaseOpeningCase,
  appNewsCase,
  dentalPlanCase,
  dentalOfferCase,
  dentalOfferItemCase,
  dentalPlanItemCase,
  dentalAnswerCase,
  dentalAnswerItemCase,
  dentalAppAnswerCase,
  dentalItemBookingCase,
  dentalChargeCase,
  dentalDoneCase,
  dentalDoneRecordCase,
  dentalReviewCase,
  invoiceLineDoctorCase,
  invoiceReductionCase,
  invoiceReductionLineCase,
  consentTextCase,
  dentalConsentCase,
  dentalConsentItemCase,
  dentalDoneConsentCase,
];
