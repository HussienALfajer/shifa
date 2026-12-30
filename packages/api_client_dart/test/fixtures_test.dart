// Shared response fixtures (packages/contracts/fixtures/responses.json)
// decode through the generated models, so the Dart and TypeScript clients
// are tested on the same data.
import 'dart:convert';
import 'dart:io';

import 'package:api_client_dart/api_client_dart.dart';
import 'package:test/test.dart';

typedef _Json = Map<String, dynamic>;

final _decoders = <String, Object Function(_Json)>{
  'HealthStatus': (json) => HealthStatus.fromJson(json).toJson(),
  'ErrorEnvelope': (json) => ErrorEnvelope.fromJson(json).toJson(),
  'MessagingEvents': (json) => MessagingEvents.fromJson(json).toJson(),
  'DelayAudience': (json) => DelayAudience.fromJson(json).toJson(),
  'TaskList': (json) => TaskList.fromJson(json).toJson(),
  'FollowUpList': (json) => FollowUpList.fromJson(json).toJson(),
  'FollowUpsReminded': (json) => FollowUpsReminded.fromJson(json).toJson(),
  'ReplyList': (json) => ReplyList.fromJson(json).toJson(),
  'MessageHistory': (json) => MessageHistory.fromJson(json).toJson(),
  'NoticeList': (json) => NoticeList.fromJson(json).toJson(),
  'ClinicExportPage': (json) => ClinicExportPage.fromJson(json).toJson(),
  'PatientPlans': (json) => PatientPlans.fromJson(json).toJson(),
  'PlanAnswered': (json) => PlanAnswered.fromJson(json).toJson(),
  'PaperAnswered': (json) => PaperAnswered.fromJson(json).toJson(),
  'DeskPlans': (json) => DeskPlans.fromJson(json).toJson(),
  'PlanAgreed': (json) => PlanAgreed.fromJson(json).toJson(),
  'PlanAccount': (json) => PlanAccount.fromJson(json).toJson(),
  'StopPreview': (json) => StopPreview.fromJson(json).toJson(),
  'PlanStoppedCharged': (json) => PlanStoppedCharged.fromJson(json).toJson(),
  // B-02-09
  'PatientConsents': (json) => PatientConsents.fromJson(json).toJson(),
  'ConsentPage': (json) => ConsentPage.fromJson(json).toJson(),
  'ConsentTexts': (json) => ConsentTexts.fromJson(json).toJson(),
  'DeviceReturned': (json) => DeviceReturned.fromJson(json).toJson(),
  'Reviews': (json) => Reviews.fromJson(json).toJson(),
  'ReviewDone': (json) => ReviewDone.fromJson(json).toJson(),
  'AppAnswers': (json) => AppAnswers.fromJson(json).toJson(),
  'ExportJob': (json) => ExportJob.fromJson(json).toJson(),
  'ClinicExportNotices': (json) => ClinicExportNotices.fromJson(json).toJson(),
  'Plan': (json) => Plan.fromJson(json).toJson(),
  'SessionView': (json) => SessionView.fromJson(json).toJson(),
  'SessionList': (json) => SessionList.fromJson(json).toJson(),
  'EndedSessions': (json) => EndedSessions.fromJson(json).toJson(),
  'SetupLinkView': (json) => SetupLinkView.fromJson(json).toJson(),
  'TotpEnrolStart': (json) => TotpEnrolStart.fromJson(json).toJson(),
  'MfaEnrolled': (json) => MfaEnrolled.fromJson(json).toJson(),
  'ClinicList': (json) => ClinicList.fromJson(json).toJson(),
  'ClinicCreated': (json) => ClinicCreated.fromJson(json).toJson(),
  'MemberDetail': (json) => MemberDetail.fromJson(json).toJson(),
  'InvitationView': (json) => InvitationView.fromJson(json).toJson(),
  'PermissionDefaults': (json) => PermissionDefaults.fromJson(json).toJson(),
  'ClinicSettings': (json) => ClinicSettings.fromJson(json).toJson(),
  'BranchList': (json) => BranchList.fromJson(json).toJson(),
  'ArchiveBranchPreview': (json) =>
      ArchiveBranchPreview.fromJson(json).toJson(),
  'MyClinics': (json) => MyClinics.fromJson(json).toJson(),
  'ActiveClinic': (json) => ActiveClinic.fromJson(json).toJson(),
  'DeviceKey': (json) => DeviceKey.fromJson(json).toJson(),
  'MyProfile': (json) => MyProfile.fromJson(json).toJson(),
  'MfaStatus': (json) => MfaStatus.fromJson(json).toJson(),
  'RecoveryCodes': (json) => RecoveryCodes.fromJson(json).toJson(),
  'MfaPassed': (json) => MfaPassed.fromJson(json).toJson(),
  'ClinicEntitlements': (json) => ClinicEntitlements.fromJson(json).toJson(),
  'EntitlementItem': (json) => EntitlementItem.fromJson(json).toJson(),
  'OverrideHistory': (json) => OverrideHistory.fromJson(json).toJson(),
  'TypePreview': (json) => TypePreview.fromJson(json).toJson(),
  // A-02-03
  'Capabilities': (json) => Capabilities.fromJson(json).toJson(),
  'Subscription': (json) => Subscription.fromJson(json).toJson(),
  'FlagList': (json) => FlagList.fromJson(json).toJson(),
  'FlagView': (json) => FlagView.fromJson(json).toJson(),
  // A-02-04
  'ClinicSettingList': (json) => ClinicSettingList.fromJson(json).toJson(),
  'SettingView': (json) => SettingView.fromJson(json).toJson(),
  'PlatformSupportGrants': (json) =>
      PlatformSupportGrants.fromJson(json).toJson(),
  'ClinicSupportGrants': (json) => ClinicSupportGrants.fromJson(json).toJson(),
  // A-02-06
  'CityList': (json) => CityList.fromJson(json).toJson(),
  'City': (json) => City.fromJson(json).toJson(),
  'ClinicPlaces': (json) => ClinicPlaces.fromJson(json).toJson(),
  // A-02-07
  'AnnouncementList': (json) => AnnouncementList.fromJson(json).toJson(),
  'MyAnnouncements': (json) => MyAnnouncements.fromJson(json).toJson(),
  'ClinicUsage': (json) => ClinicUsage.fromJson(json).toJson(),
  // A-03-02
  'PatientChart': (json) => PatientChart.fromJson(json).toJson(),
  'PatientCount': (json) => PatientCount.fromJson(json).toJson(),
  // A-03-03
  'PatientSearchResults': (json) =>
      PatientSearchResults.fromJson(json).toJson(),
  'PatientSearchResult': (json) => PatientSearchResult.fromJson(json).toJson(),
  // A-03-04: duplicates, family and treating doctors.
  'DuplicateCandidates': (json) => DuplicateCandidates.fromJson(json).toJson(),
  'DuplicateCandidate': (json) => DuplicateCandidate.fromJson(json).toJson(),
  'PatientFamily': (json) => PatientFamily.fromJson(json).toJson(),
  'FamilyMember': (json) => FamilyMember.fromJson(json).toJson(),
  'PatientDoctors': (json) => PatientDoctors.fromJson(json).toJson(),
  'TreatingDoctor': (json) => TreatingDoctor.fromJson(json).toJson(),
  // A-03-05: custom field definitions (the owner's view) and the form's fields.
  'PatientFieldDefinitions': (json) =>
      PatientFieldDefinitions.fromJson(json).toJson(),
  'PatientFormFields': (json) => PatientFormFields.fromJson(json).toJson(),
  // A-03-07: the chart read log, the recent list, "my patients only" impact.
  'ChartReadPage': (json) => ChartReadPage.fromJson(json).toJson(),
  'RecentPatients': (json) => RecentPatients.fromJson(json).toJson(),
  'MyPatientsImpact': (json) => MyPatientsImpact.fromJson(json).toJson(),
  // A-03-08: the merge preview.
  'PatientMergePreview': (json) => PatientMergePreview.fromJson(json).toJson(),
  // A-04-02: a branch's rooms and the clinic's appointment types.
  'RoomList': (json) => RoomList.fromJson(json).toJson(),
  'AppointmentTypeList': (json) => AppointmentTypeList.fromJson(json).toJson(),
  // A-04-03: a doctor's week, the branch's doctors, the booking's doctors.
  'Schedule': (json) => Schedule.fromJson(json).toJson(),
  'ScheduleDoctorList': (json) => ScheduleDoctorList.fromJson(json).toJson(),
  'BookingDoctorList': (json) => BookingDoctorList.fromJson(json).toJson(),
  // A-04-03: leave, extra shifts and closures; a doctor's resolved shifts.
  'ScheduleExceptionList': (json) =>
      ScheduleExceptionList.fromJson(json).toJson(),
  'ResolvedShiftList': (json) => ResolvedShiftList.fromJson(json).toJson(),
  // A-04-04: a booking's card and a doctor's free time.
  'AppointmentCard': (json) => AppointmentCard.fromJson(json).toJson(),
  'FreeTime': (json) => FreeTime.fromJson(json).toJson(),
  // A-04-05: an appointment's detail with its history.
  'AppointmentDetail': (json) => AppointmentDetail.fromJson(json).toJson(),
  // A-04-05: «مواعيد تحتاج نقلاً» and a zone change's preview.
  'NeedsMoving': (json) => NeedsMoving.fromJson(json).toJson(),
  // A-05-02: today's queues, a move, the search, a doctor's list, a device.
  'QueueToday': (json) => QueueToday.fromJson(json).toJson(),
  'QueueMoveResult': (json) => QueueMoveResult.fromJson(json).toJson(),
  'QueueSearchResult': (json) => QueueSearchResult.fromJson(json).toJson(),
  'QueueList': (json) => QueueList.fromJson(json).toJson(),
  'DeviceRef': (json) => DeviceRef.fromJson(json).toJson(),
  // A-05-03: the queue settings and their saves.
  'QueueSettings': (json) => QueueSettings.fromJson(json).toJson(),
  'QueueDoctorSettingResult': (json) =>
      QueueDoctorSettingResult.fromJson(json).toJson(),
  'QueueBranchSettingsResult': (json) =>
      QueueBranchSettingsResult.fromJson(json).toJson(),
  // A-06-02: the billing settings and the billing context.
  'BillingSettings': (json) => BillingSettings.fromJson(json).toJson(),
  'BillingContext': (json) => BillingContext.fromJson(json).toJson(),
  'RatesNow': (json) => RatesNow.fromJson(json).toJson(),
  'RateHistory': (json) => RateHistory.fromJson(json).toJson(),
  'EnterRateResult': (json) => EnterRateResult.fromJson(json).toJson(),
  // A-06-04a: the price list.
  'ServiceDetail': (json) => ServiceDetail.fromJson(json).toJson(),
  'ServiceSaved': (json) => ServiceSaved.fromJson(json).toJson(),
  'ServicePage': (json) => ServicePage.fromJson(json).toJson(),
  'BranchServiceList': (json) => BranchServiceList.fromJson(json).toJson(),
  'Visit': (json) => Visit.fromJson(json).toJson(),
  'SaveNoteResult': (json) => SaveNoteResult.fromJson(json).toJson(),
  // A-07-03: vitals and the clinical settings.
  'VitalsSaved': (json) => VitalsSaved.fromJson(json).toJson(),
  'VitalsContext': (json) => VitalsContext.fromJson(json).toJson(),
  'ClinicalSettings': (json) => ClinicalSettings.fromJson(json).toJson(),
  'ClinicalSettingsChanges': (json) =>
      ClinicalSettingsChanges.fromJson(json).toJson(),
  // A-07-04: diagnoses, the problem list and the platform's clinical lists.
  'DiagnosisStart': (json) => DiagnosisStart.fromJson(json).toJson(),
  'DiagnosisSearchResult': (json) =>
      DiagnosisSearchResult.fromJson(json).toJson(),
  'Diagnosis': (json) => Diagnosis.fromJson(json).toJson(),
  'FavouriteDiagnosis': (json) => FavouriteDiagnosis.fromJson(json).toJson(),
  'Problem': (json) => Problem.fromJson(json).toJson(),
  // A-07-06: copying, services and «عباراتي».
  'PreviousSection': (json) => PreviousSection.fromJson(json).toJson(),
  'VisitService': (json) => VisitService.fromJson(json).toJson(),
  'VisitServiceChoices': (json) => VisitServiceChoices.fromJson(json).toJson(),
  // A-07-07: addenda and the visits to sign.
  'Addendum': (json) => Addendum.fromJson(json).toJson(),
  'UnsignedVisits': (json) => UnsignedVisits.fromJson(json).toJson(),
  // A-07-08
  'Upload': (json) => Upload.fromJson(json).toJson(),
  'UploadOffset': (json) => UploadOffset.fromJson(json).toJson(),
  'UploadedFile': (json) => UploadedFile.fromJson(json).toJson(),
  // A-08-02: drugs, the letterhead and a doctor's print profile.
  'Drug': (json) => Drug.fromJson(json).toJson(),
  'PrescriptionPage': (json) => PrescriptionPage.fromJson(json).toJson(),
  'PrescriptionPreview': (json) => PrescriptionPreview.fromJson(json).toJson(),
  'DocumentView': (json) => DocumentView.fromJson(json).toJson(),
  'VisitRelease': (json) => VisitRelease.fromJson(json).toJson(),
  'TeethCopyPreview': (json) => TeethCopyPreview.fromJson(json).toJson(),
  'TeethPreview': (json) => TeethPreview.fromJson(json).toJson(),
  'VisitSummaryDraft': (json) => VisitSummaryDraft.fromJson(json).toJson(),
  'PatientAppSettings': (json) => PatientAppSettings.fromJson(json).toJson(),
  'CancelledDocument': (json) => CancelledDocument.fromJson(json).toJson(),
  'LastPrescription': (json) => LastPrescription.fromJson(json).toJson(),
  'TodayDocuments': (json) => TodayDocuments.fromJson(json).toJson(),
  'BlankSheet': (json) => BlankSheet.fromJson(json).toJson(),
  'MyRxTemplates': (json) => MyRxTemplates.fromJson(json).toJson(),
  // A-08-05: a report's draft and the plan bundles.
  'ReportPage': (json) => ReportPage.fromJson(json).toJson(),
  'ReportAddressees': (json) => ReportAddressees.fromJson(json).toJson(),
  'PlanBundles': (json) => PlanBundles.fromJson(json).toJson(),
  'BundlePreview': (json) => BundlePreview.fromJson(json).toJson(),
  'VisitPlan': (json) => VisitPlan.fromJson(json).toJson(),
  'DrugStart': (json) => DrugStart.fromJson(json).toJson(),
  'DrugSearchResult': (json) => DrugSearchResult.fromJson(json).toJson(),
  'FavouriteDrugs': (json) => FavouriteDrugs.fromJson(json).toJson(),
  'PlatformRxTemplates': (json) => PlatformRxTemplates.fromJson(json).toJson(),
  'ReportWordings': (json) => ReportWordings.fromJson(json).toJson(),
  'ClinicDrug': (json) => ClinicDrug.fromJson(json).toJson(),
  'ClinicDrugs': (json) => ClinicDrugs.fromJson(json).toJson(),
  'ClinicalListFound': (json) => ClinicalListFound.fromJson(json).toJson(),
  'HiddenClinicalList': (json) => HiddenClinicalList.fromJson(json).toJson(),
  'PrintProfile': (json) => PrintProfile.fromJson(json).toJson(),
  'PrintSettings': (json) => PrintSettings.fromJson(json).toJson(),
  // A-07-09: attachments and an expense's photo.
  'AttachContext': (json) => AttachContext.fromJson(json).toJson(),
  'AttachmentSummary': (json) => AttachmentSummary.fromJson(json).toJson(),
  'AttachmentList': (json) => AttachmentList.fromJson(json).toJson(),
  'FileLink': (json) => FileLink.fromJson(json).toJson(),
  'SessionMovement': (json) => SessionMovement.fromJson(json).toJson(),
  'UnsignedByDoctor': (json) => UnsignedByDoctor.fromJson(json).toJson(),
  'DeletedVisits': (json) => DeletedVisits.fromJson(json).toJson(),
  'PhraseBook': (json) => PhraseBook.fromJson(json).toJson(),
  'DoctorPhrase': (json) => DoctorPhrase.fromJson(json).toJson(),
  'ClinicalLists': (json) => ClinicalLists.fromJson(json).toJson(),
  'ClinicalList': (json) => ClinicalList.fromJson(json).toJson(),
  'ClinicalListVersions': (json) =>
      ClinicalListVersions.fromJson(json).toJson(),
  'ClinicalListVersion': (json) => ClinicalListVersion.fromJson(json).toJson(),
  'ClinicalListItems': (json) => ClinicalListItems.fromJson(json).toJson(),
  'ClinicalListDiff': (json) => ClinicalListDiff.fromJson(json).toJson(),
  'QueueEntryVisit': (json) => QueueEntryVisit.fromJson(json).toJson(),
  // A-07-05: the chart's history, alerts, cards and timeline.
  'PatientAlerts': (json) => PatientAlerts.fromJson(json).toJson(),
  'PatientHistory': (json) => PatientHistory.fromJson(json).toJson(),
  'HistoryItem': (json) => HistoryItem.fromJson(json).toJson(),
  'NoKnownAllergyResult': (json) =>
      NoKnownAllergyResult.fromJson(json).toJson(),
  'HistoryReviewResult': (json) => HistoryReviewResult.fromJson(json).toJson(),
  'HistoryRevisions': (json) => HistoryRevisions.fromJson(json).toJson(),
  'ChartSummary': (json) => ChartSummary.fromJson(json).toJson(),
  'ChartTimeline': (json) => ChartTimeline.fromJson(json).toJson(),
  'VisitBrief': (json) => VisitBrief.fromJson(json).toJson(),
  'AllergenList': (json) => AllergenList.fromJson(json).toJson(),
  // A-05-03: the walk-in options and a walk-in added.
  'QueueWalkInOptions': (json) => QueueWalkInOptions.fromJson(json).toJson(),
  'RealtimeToken': (json) => RealtimeToken.fromJson(json).toJson(),
  'AddWalkInResult': (json) => AddWalkInResult.fromJson(json).toJson(),
  'TimeZonePreview': (json) => TimeZonePreview.fromJson(json).toJson(),
  'OfflineChanges': (json) => OfflineChanges.fromJson(json).toJson(),
  // A-05-09: an upload's results.
  'OfflineCommandsResult': (json) =>
      OfflineCommandsResult.fromJson(json).toJson(),
  // A-05-07: a ticket (arrival, walk-in and reprint).
  'Ticket': (json) => Ticket.fromJson(json).toJson(),
  'PublicQueueStatus': (json) => PublicQueueStatus.fromJson(json).toJson(),
  // A-04-05: the calendar's day and the chart's appointments card.
  'CalendarDay': (json) => CalendarDay.fromJson(json).toJson(),
  'PatientAppointmentsCard': (json) =>
      PatientAppointmentsCard.fromJson(json).toJson(),
  // A-06-04b: an invoice, a void with its replacement, today's unpaid list,
  // the A5 print data.
  'Invoice': (json) => Invoice.fromJson(json).toJson(),
  'InvoiceVoidResult': (json) => InvoiceVoidResult.fromJson(json).toJson(),
  'UnpaidInvoiceList': (json) => UnpaidInvoiceList.fromJson(json).toJson(),
  'InvoicePrint': (json) => InvoicePrint.fromJson(json).toJson(),
  // A-06-05: the own cash session (blind before the count), a branch day,
  // the Z report.
  'MySession': (json) => MySession.fromJson(json).toJson(),
  'VoicePackList': (json) => VoicePackList.fromJson(json).toJson(),
  'VoiceClipList': (json) => VoiceClipList.fromJson(json).toJson(),
  'MarkedVoiceClip': (json) => MarkedVoiceClip.fromJson(json).toJson(),
  'PlayList': (json) => PlayList.fromJson(json).toJson(),
  // A-10-03: a branch's voice, its mute, the call log, the screen that speaks
  'QueueVoice': (json) => QueueVoice.fromJson(json).toJson(),
  'VoiceMute': (json) => VoiceMute.fromJson(json).toJson(),
  'CallLog': (json) => CallLog.fromJson(json).toJson(),
  'ScreenState': (json) => ScreenState.fromJson(json).toJson(),
  'SessionDay': (json) => SessionDay.fromJson(json).toJson(),
  'ZReport': (json) => ZReport.fromJson(json).toJson(),
  // A-06-06: a payment preview, a receipt with its lines, the receipt print.
  'PaymentPreview': (json) => PaymentPreview.fromJson(json).toJson(),
  'Receipt': (json) => Receipt.fromJson(json).toJson(),
  'ReceiptLine': (json) => ReceiptLine.fromJson(json).toJson(),
  'ReceiptPrint': (json) => ReceiptPrint.fromJson(json).toJson(),
  // A-06-07: the patient's balance and movements, a refund preview,
  // commission rules.
  'PatientBalance': (json) => PatientBalance.fromJson(json).toJson(),
  'PatientMovements': (json) => PatientMovements.fromJson(json).toJson(),
  'RefundPreview': (json) => RefundPreview.fromJson(json).toJson(),
  'CommissionRules': (json) => CommissionRules.fromJson(json).toJson(),
  // A-09-02: WhatsApp of a clinic and the platform, a phone's proof and claim.
  'WhatsAppState': (json) => WhatsAppState.fromJson(json).toJson(),
  'WhatsAppRisk': (json) => WhatsAppRisk.fromJson(json).toJson(),
  'WhatsAppQr': (json) => WhatsAppQr.fromJson(json).toJson(),
  'WhatsAppUnlinked': (json) => WhatsAppUnlinked.fromJson(json).toJson(),
  'WhatsAppTest': (json) => WhatsAppTest.fromJson(json).toJson(),
  'OptInPoster': (json) => OptInPoster.fromJson(json).toJson(),
  'PlatformMessaging': (json) => PlatformMessaging.fromJson(json).toJson(),
  'ClinicMessagingStopped': (json) =>
      ClinicMessagingStopped.fromJson(json).toJson(),
  'PhoneProof': (json) => PhoneProof.fromJson(json).toJson(),
  'PasswordResetStatus': (json) => PasswordResetStatus.fromJson(json).toJson(),
  'PhoneClaim': (json) => PhoneClaim.fromJson(json).toJson(),
  'PhoneClaimVerified': (json) => PhoneClaimVerified.fromJson(json).toJson(),
  // A-11a-04: booking online, the patient's account, the clinic's requests
  'Hold': (json) => Hold.fromJson(json).toJson(),
  'PatientSignIn': (json) => PatientSignIn.fromJson(json).toJson(),
  'PatientSession': (json) => PatientSession.fromJson(json).toJson(),
  'BookingReview': (json) => BookingReview.fromJson(json).toJson(),
  'MyAppointmentList': (json) => MyAppointmentList.fromJson(json).toJson(),
  'MyTurn': (json) => MyTurn.fromJson(json).toJson(),
  'OnlineRequestList': (json) => OnlineRequestList.fromJson(json).toJson(),
  // A-11b-04: the people of an account, their charts, papers, health and inbox
  'AccountPerson': (json) => AccountPerson.fromJson(json).toJson(),
  'FoundChartList': (json) => FoundChartList.fromJson(json).toJson(),
  'PaperDetail': (json) => PaperDetail.fromJson(json).toJson(),
  'PersonHealth': (json) => PersonHealth.fromJson(json).toJson(),
  'InboxList': (json) => InboxList.fromJson(json).toJson(),
  'AccountRecoveryRead': (json) => AccountRecoveryRead.fromJson(json).toJson(),
  'WebDeletion': (json) => WebDeletion.fromJson(json).toJson(),
  // A-12-02
  'Report': (json) => Report.fromJson(json).toJson(),
  'ReportRows': (json) => ReportRows.fromJson(json).toJson(),
  'ReportsHome': (json) => ReportsHome.fromJson(json).toJson(),
  'ReportFile': (json) => ReportFile.fromJson(json).toJson(),
  'ReportFileList': (json) => ReportFileList.fromJson(json).toJson(),
  'Statement': (json) => Statement.fromJson(json).toJson(),
  'StatementList': (json) => StatementList.fromJson(json).toJson(),
  'WaitingStatements': (json) => WaitingStatements.fromJson(json).toJson(),
  'WaitingSessions': (json) => WaitingSessions.fromJson(json).toJson(),
  'Home': (json) => Home.fromJson(json).toJson(),
  'MyStatements': (json) => MyStatements.fromJson(json).toJson(),
  'PayoutPreview': (json) => PayoutPreview.fromJson(json).toJson(),
  'LiveStatement': (json) => LiveStatement.fromJson(json).toJson(),
  'InstallmentCallResult': (json) =>
      InstallmentCallResult.fromJson(json).toJson(),
};

_Json _readFixtures() {
  final file = File('../contracts/fixtures/responses.json');
  return jsonDecode(file.readAsStringSync()) as _Json;
}

/// JSON as it would go over the wire: nested models encoded, absent optional
/// fields dropped.
Object? _wire(Object? value) => _withoutNulls(jsonDecode(jsonEncode(value)));

Object? _withoutNulls(Object? value) => switch (value) {
  final Map<String, dynamic> map => {
    for (final e in map.entries)
      if (e.value != null) e.key: _withoutNulls(e.value),
  },
  final List<dynamic> list => list.map(_withoutNulls).toList(),
  _ => value,
};

void main() {
  final fixtures = _readFixtures();
  final valid = (fixtures['valid'] as List<dynamic>).cast<_Json>();
  final invalid = (fixtures['invalid'] as List<dynamic>).cast<_Json>();

  group('valid fixtures', () {
    for (final fixture in valid) {
      test('decode and round-trip: ${fixture['name']}', () {
        final decode = _decoders[fixture['schema']];
        expect(
          decode,
          isNotNull,
          reason: 'no decoder for ${fixture['schema']}',
        );
        final body = fixture['body'] as _Json;
        final encoded = _wire(decode!(body));
        if (fixture['extraFields'] == true) {
          // Fields added later are ignored, never fatal.
          expect(encoded, isA<Map<String, dynamic>>());
        } else {
          expect(encoded, equals(_wire(body)));
        }
      });
    }
  });

  group('invalid fixtures', () {
    for (final fixture in invalid) {
      test('are rejected: ${fixture['name']}', () {
        final decode = _decoders[fixture['schema']]!;
        expect(() => decode(fixture['body'] as _Json), throwsA(anything));
      });
    }
  });

  group('generated models keep the contract', () {
    test('an unknown error code is rejected, not mapped to a fallback', () {
      expect(
        () => ErrorEnvelope.fromJson({
          'error': {'code': 'im_a_teapot', 'message': 'Teapot'},
        }),
        throwsA(anything),
      );
    });

    test('string enums are exhaustive and keep their wire values', () {
      final codes = valid
          .where((f) => f['schema'] == 'ErrorEnvelope')
          .map((f) => ((f['body'] as _Json)['error'] as _Json)['code'])
          .toSet();
      expect(ErrorCode.values, hasLength(codes.length));
      // Zod's eleven issue codes and the API's own area_not_in_city (A-02-06).
      expect(ValidationIssueCode.values, hasLength(12));
    });

    test('required fields are non-null and optional fields stay nullable', () {
      final envelope = ErrorEnvelope.fromJson({
        'error': {'code': 'not_found', 'message': 'Not found'},
      });
      // The explicit non-null types below are the check: they stop compiling
      // if the generator makes a required field nullable.
      // ignore: omit_local_variable_types
      final ErrorBody body = envelope.error;
      // Non-null type is the check.
      // ignore: omit_local_variable_types
      final String message = body.message;
      // Non-null type is the check.
      // ignore: omit_local_variable_types
      final ErrorCode code = body.code;
      expect(message, 'Not found');
      expect(code, ErrorCode.notFound);
      expect(body.details, isNull);

      final issues = ErrorEnvelope.fromJson({
        'error': {
          'code': 'validation_failed',
          'message': 'Validation failed',
          'details': [
            {'path': 'body.phone', 'code': 'invalid_format'},
          ],
        },
      }).error.details;
      expect(issues, hasLength(1));
      // Non-null type is the check.
      // ignore: omit_local_variable_types
      final String path = issues!.single.path;
      expect(path, 'body.phone');
      expect(issues.single.code, ValidationIssueCode.invalidFormat);
    });
  });
}
