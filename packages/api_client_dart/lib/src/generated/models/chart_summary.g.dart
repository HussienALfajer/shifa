// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartSummary _$ChartSummaryFromJson(Map<String, dynamic> json) => ChartSummary(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
      .toList(),
  lastVisits: (json['lastVisits'] as List<dynamic>)
      .map((e) => ChartVisit.fromJson(e as Map<String, dynamic>))
      .toList(),
  medications: (json['medications'] as List<dynamic>)
      .map((e) => CurrentMedication.fromJson(e as Map<String, dynamic>))
      .toList(),
  problems: (json['problems'] as List<dynamic>)
      .map((e) => Problem.fromJson(e as Map<String, dynamic>))
      .toList(),
  reviewedHistory: json['reviewedHistory'] == null
      ? null
      : HistoryReviewed.fromJson(
          json['reviewedHistory'] as Map<String, dynamic>,
        ),
  teeth: $enumDecodeNullable(_$MouthAccessEnumMap, json['teeth']),
  vitalsTrend: (json['vitalsTrend'] as List<dynamic>)
      .map((e) => VitalTrend.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ChartSummaryToJson(ChartSummary instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'lastVisits': instance.lastVisits,
      'medications': instance.medications,
      'problems': instance.problems,
      'reviewedHistory': instance.reviewedHistory,
      'teeth': instance.teeth,
      'vitalsTrend': instance.vitalsTrend,
    };

const _$ClinicalActionEnumMap = {
  ClinicalAction.editNote: 'edit_note',
  ClinicalAction.copyPrevious: 'copy_previous',
  ClinicalAction.addVitals: 'add_vitals',
  ClinicalAction.addDiagnosis: 'add_diagnosis',
  ClinicalAction.editDiagnosis: 'edit_diagnosis',
  ClinicalAction.addService: 'add_service',
  ClinicalAction.removeService: 'remove_service',
  ClinicalAction.bookFollowUp: 'book_follow_up',
  ClinicalAction.sign: 'sign',
  ClinicalAction.addAddendum: 'add_addendum',
  ClinicalAction.attach: 'attach',
  ClinicalAction.deleteEmpty: 'delete_empty',
  ClinicalAction.editHistory: 'edit_history',
  ClinicalAction.endHistory: 'end_history',
  ClinicalAction.confirmSelfReported: 'confirm_self_reported',
  ClinicalAction.markReviewed: 'mark_reviewed',
  ClinicalAction.resolveProblem: 'resolve_problem',
  ClinicalAction.hideAttachment: 'hide_attachment',
  ClinicalAction.restoreAttachment: 'restore_attachment',
  ClinicalAction.editAttachment: 'edit_attachment',
  ClinicalAction.viewHidden: 'view_hidden',
  ClinicalAction.writePrescription: 'write_prescription',
  ClinicalAction.editPrescription: 'edit_prescription',
  ClinicalAction.issuePrescription: 'issue_prescription',
  ClinicalAction.discardPrescription: 'discard_prescription',
  ClinicalAction.saveTemplate: 'save_template',
  ClinicalAction.printDocument: 'print_document',
  ClinicalAction.cancelDocument: 'cancel_document',
  ClinicalAction.replaceDocument: 'replace_document',
  ClinicalAction.copyLines: 'copy_lines',
  ClinicalAction.editReport: 'edit_report',
  ClinicalAction.issueReport: 'issue_report',
  ClinicalAction.discardReport: 'discard_report',
  ClinicalAction.editBundle: 'edit_bundle',
  ClinicalAction.shareBundle: 'share_bundle',
};

const _$MouthAccessEnumMap = {
  MouthAccess.record: 'record',
  MouthAccess.read: 'read',
  MouthAccess.off: 'off',
};
