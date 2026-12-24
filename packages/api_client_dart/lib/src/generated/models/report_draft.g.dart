// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_draft.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportDraft _$ReportDraftFromJson(Map<String, dynamic> json) => ReportDraft(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
      .toList(),
  answers: (json['answers'] as List<dynamic>)
      .map((e) => ReportAnswer.fromJson(e as Map<String, dynamic>))
      .toList(),
  customFields: (json['customFields'] as List<dynamic>)
      .map((e) => FrozenField.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  kind: $enumDecode(_$ReportKindEnumMap, json['kind']),
  leave: json['leave'] == null
      ? null
      : LeaveSpan.fromJson(json['leave'] as Map<String, dynamic>),
  missing: (json['missing'] as List<dynamic>).map((e) => e as String).toList(),
  overlaps: (json['overlaps'] as List<dynamic>)
      .map((e) => LeaveOverlap.fromJson(e as Map<String, dynamic>))
      .toList(),
  patientId: json['patientId'] as String,
  prefill: ReportPrefill.fromJson(json['prefill'] as Map<String, dynamic>),
  replaces: json['replaces'] == null
      ? null
      : ReplacedDocument.fromJson(json['replaces'] as Map<String, dynamic>),
  template: ReportTemplate.fromJson(json['template'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  version: (json['version'] as num).toInt(),
  visit: json['visit'] == null
      ? null
      : ReportVisit.fromJson(json['visit'] as Map<String, dynamic>),
  warnings: (json['warnings'] as List<dynamic>)
      .map((e) => ReportWarning.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReportDraftToJson(ReportDraft instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'answers': instance.answers,
      'customFields': instance.customFields,
      'id': instance.id,
      'kind': instance.kind,
      'leave': instance.leave,
      'missing': instance.missing,
      'overlaps': instance.overlaps,
      'patientId': instance.patientId,
      'prefill': instance.prefill,
      'replaces': instance.replaces,
      'template': instance.template,
      'updatedAt': instance.updatedAt.toIso8601String(),
      'version': instance.version,
      'visit': instance.visit,
      'warnings': instance.warnings,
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

const _$ReportKindEnumMap = {
  ReportKind.sickLeave: 'sick_leave',
  ReportKind.medicalReport: 'medical_report',
  ReportKind.referral: 'referral',
};
