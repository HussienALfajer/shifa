// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_bundle.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanBundle _$PlanBundleFromJson(Map<String, dynamic> json) => PlanBundle(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
      .toList(),
  id: json['id'] as String,
  lastUsedAt: json['lastUsedAt'] == null
      ? null
      : DateTime.parse(json['lastUsedAt'] as String),
  name: json['name'] as String,
  own: json['own'] as bool,
  owner: BundleOwner.fromJson(json['owner'] as Map<String, dynamic>),
  parts: BundleParts.fromJson(json['parts'] as Map<String, dynamic>),
  shared: json['shared'] as bool,
  useCount: (json['useCount'] as num).toInt(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PlanBundleToJson(PlanBundle instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'id': instance.id,
      'lastUsedAt': instance.lastUsedAt?.toIso8601String(),
      'name': instance.name,
      'own': instance.own,
      'owner': instance.owner,
      'parts': instance.parts,
      'shared': instance.shared,
      'useCount': instance.useCount,
      'version': instance.version,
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
