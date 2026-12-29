// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Visit _$VisitFromJson(Map<String, dynamic> json) => Visit(
  addenda: (json['addenda'] as List<dynamic>)
      .map((e) => Addendum.fromJson(e as Map<String, dynamic>))
      .toList(),
  alerts: (json['alerts'] as List<dynamic>)
      .map((e) => AlertChip.fromJson(e as Map<String, dynamic>))
      .toList(),
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
      .toList(),
  appointment: json['appointment'] == null
      ? null
      : VisitAppointment.fromJson(json['appointment'] as Map<String, dynamic>),
  attachments: (json['attachments'] as List<dynamic>)
      .map((e) => AttachmentSummary.fromJson(e as Map<String, dynamic>))
      .toList(),
  branchId: json['branchId'] as String,
  bundles: (json['bundles'] as List<dynamic>)
      .map((e) => AppliedBundle.fromJson(e as Map<String, dynamic>))
      .toList(),
  createdAt: DateTime.parse(json['createdAt'] as String),
  dentalInNote: (json['dentalInNote'] as List<dynamic>)
      .map((e) => DentalInNote.fromJson(e as Map<String, dynamic>))
      .toList(),
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => Diagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  doctor: VisitDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  empty: json['empty'] as bool,
  followUp: json['followUp'] == null
      ? null
      : VisitFollowUp.fromJson(json['followUp'] as Map<String, dynamic>),
  id: json['id'] as String,
  own: json['own'] as bool,
  patient: PatientHead.fromJson(json['patient'] as Map<String, dynamic>),
  plannedFollowUp: json['plannedFollowUp'] == null
      ? null
      : VisitPlannedFollowUp.fromJson(
          json['plannedFollowUp'] as Map<String, dynamic>,
        ),
  prescriptions: (json['prescriptions'] as List<dynamic>)
      .map((e) => VisitPrescription.fromJson(e as Map<String, dynamic>))
      .toList(),
  reasonForVisit: json['reasonForVisit'] as String?,
  sections: (json['sections'] as List<dynamic>)
      .map((e) => VisitNoteSection.fromJson(e as Map<String, dynamic>))
      .toList(),
  services: (json['services'] as List<dynamic>)
      .map((e) => VisitService.fromJson(e as Map<String, dynamic>))
      .toList(),
  servicesVersion: json['servicesVersion'] as String,
  signed: json['signed'] == null
      ? null
      : VisitSigned.fromJson(json['signed'] as Map<String, dynamic>),
  state: $enumDecode(_$VisitStateEnumMap, json['state']),
  summary: VisitChartSummary.fromJson(json['summary'] as Map<String, dynamic>),
  supportSession: json['supportSession'] as bool,
  teeth: $enumDecodeNullable(_$MouthAccessEnumMap, json['teeth']),
  template: VisitTemplate.fromJson(json['template'] as Map<String, dynamic>),
  timeZone: json['timeZone'] as String,
  updatedAt: DateTime.parse(json['updatedAt'] as String),
  version: (json['version'] as num).toInt(),
  visitType: VisitType.fromJson(json['visitType'] as Map<String, dynamic>),
  vitals: (json['vitals'] as List<dynamic>)
      .map((e) => VitalsSet.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$VisitToJson(Visit instance) => <String, dynamic>{
  'addenda': instance.addenda,
  'alerts': instance.alerts,
  'allowed': instance.allowed,
  'appointment': instance.appointment,
  'attachments': instance.attachments,
  'branchId': instance.branchId,
  'bundles': instance.bundles,
  'createdAt': instance.createdAt.toIso8601String(),
  'dentalInNote': instance.dentalInNote,
  'diagnoses': instance.diagnoses,
  'doctor': instance.doctor,
  'empty': instance.empty,
  'followUp': instance.followUp,
  'id': instance.id,
  'own': instance.own,
  'patient': instance.patient,
  'plannedFollowUp': instance.plannedFollowUp,
  'prescriptions': instance.prescriptions,
  'reasonForVisit': instance.reasonForVisit,
  'sections': instance.sections,
  'services': instance.services,
  'servicesVersion': instance.servicesVersion,
  'signed': instance.signed,
  'state': instance.state,
  'summary': instance.summary,
  'supportSession': instance.supportSession,
  'teeth': instance.teeth,
  'template': instance.template,
  'timeZone': instance.timeZone,
  'updatedAt': instance.updatedAt.toIso8601String(),
  'version': instance.version,
  'visitType': instance.visitType,
  'vitals': instance.vitals,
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

const _$VisitStateEnumMap = {
  VisitState.draft: 'draft',
  VisitState.signed: 'signed',
};

const _$MouthAccessEnumMap = {
  MouthAccess.record: 'record',
  MouthAccess.read: 'read',
  MouthAccess.off: 'off',
};
