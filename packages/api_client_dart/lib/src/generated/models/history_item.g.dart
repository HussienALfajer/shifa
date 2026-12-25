// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryItem _$HistoryItemFromJson(Map<String, dynamic> json) => HistoryItem(
  agent: json['agent'] as String?,
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
      .toList(),
  alsoFrom: (json['alsoFrom'] as List<dynamic>)
      .map((e) => HistoryOrigin.fromJson(e as Map<String, dynamic>))
      .toList(),
  anticoagulant: json['anticoagulant'] as bool?,
  confirmed: json['confirmed'] == null
      ? null
      : HistoryConfirmation.fromJson(json['confirmed'] as Map<String, dynamic>),
  disease: json['disease'] == null
      ? null
      : NamedDiagnosis.fromJson(json['disease'] as Map<String, dynamic>),
  dose: json['dose'] as String?,
  ended: json['ended'] == null
      ? null
      : HistoryEnding.fromJson(json['ended'] as Map<String, dynamic>),
  expectedDate: json['expectedDate'] as String?,
  flagged: json['flagged'] as bool,
  id: json['id'] as String,
  name: json['name'] as String?,
  reaction: json['reaction'] as String?,
  recordedAt: DateTime.parse(json['recordedAt'] as String),
  recordedByName: json['recordedByName'] as String?,
  revisions: (json['revisions'] as num).toInt(),
  severity: $enumDecodeNullable(_$AllergySeverityEnumMap, json['severity']),
  sinceYear: (json['sinceYear'] as num?)?.toInt(),
  source: $enumDecode(_$HistorySourceEnumMap, json['source']),
  text: json['text'] as String?,
  type: $enumDecode(_$HistoryTypeEnumMap, json['type']),
  version: (json['version'] as num).toInt(),
  year: (json['year'] as num?)?.toInt(),
);

Map<String, dynamic> _$HistoryItemToJson(HistoryItem instance) =>
    <String, dynamic>{
      'agent': instance.agent,
      'allowed': instance.allowed,
      'alsoFrom': instance.alsoFrom,
      'anticoagulant': instance.anticoagulant,
      'confirmed': instance.confirmed,
      'disease': instance.disease,
      'dose': instance.dose,
      'ended': instance.ended,
      'expectedDate': instance.expectedDate,
      'flagged': instance.flagged,
      'id': instance.id,
      'name': instance.name,
      'reaction': instance.reaction,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'revisions': instance.revisions,
      'severity': instance.severity,
      'sinceYear': instance.sinceYear,
      'source': instance.source,
      'text': instance.text,
      'type': instance.type,
      'version': instance.version,
      'year': instance.year,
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

const _$AllergySeverityEnumMap = {
  AllergySeverity.mild: 'mild',
  AllergySeverity.moderate: 'moderate',
  AllergySeverity.severe: 'severe',
};

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};

const _$HistoryTypeEnumMap = {
  HistoryType.allergy: 'allergy',
  HistoryType.chronic: 'chronic',
  HistoryType.medication: 'medication',
  HistoryType.surgery: 'surgery',
  HistoryType.family: 'family',
  HistoryType.social: 'social',
  HistoryType.pregnancy: 'pregnancy',
  HistoryType.bloodGroup: 'blood_group',
};
