// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issued_document.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssuedDocument _$IssuedDocumentFromJson(Map<String, dynamic> json) =>
    IssuedDocument(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
          .toList(),
      cancelled: json['cancelled'] == null
          ? null
          : DocumentCancelled.fromJson(
              json['cancelled'] as Map<String, dynamic>,
            ),
      doctor: VisitDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
      id: json['id'] as String,
      issuedAt: DateTime.parse(json['issuedAt'] as String),
      kind: $enumDecode(_$DocumentKindEnumMap, json['kind']),
      number: json['number'] as DocumentNumber,
      printed: json['printed'] == null
          ? null
          : DocumentPrinted.fromJson(json['printed'] as Map<String, dynamic>),
      release: Release.fromJson(json['release'] as Map<String, dynamic>),
      replacedBy: json['replacedBy'] == null
          ? null
          : DocumentRef.fromJson(json['replacedBy'] as Map<String, dynamic>),
      replaces: json['replaces'] == null
          ? null
          : DocumentRef.fromJson(json['replaces'] as Map<String, dynamic>),
      state: $enumDecode(_$DocumentStateEnumMap, json['state']),
      storedCopy: $enumDecode(_$StoredCopyStateEnumMap, json['storedCopy']),
    );

Map<String, dynamic> _$IssuedDocumentToJson(IssuedDocument instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'cancelled': instance.cancelled,
      'doctor': instance.doctor,
      'id': instance.id,
      'issuedAt': instance.issuedAt.toIso8601String(),
      'kind': instance.kind,
      'number': instance.number,
      'printed': instance.printed,
      'release': instance.release,
      'replacedBy': instance.replacedBy,
      'replaces': instance.replaces,
      'state': instance.state,
      'storedCopy': instance.storedCopy,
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

const _$DocumentKindEnumMap = {
  DocumentKind.prescription: 'prescription',
  DocumentKind.sickLeave: 'sick_leave',
  DocumentKind.medicalReport: 'medical_report',
  DocumentKind.referral: 'referral',
  DocumentKind.dentalChart: 'dental_chart',
  DocumentKind.dentalOffer: 'dental_offer',
  DocumentKind.dentalConsent: 'dental_consent',
};

const _$DocumentStateEnumMap = {
  DocumentState.issued: 'issued',
  DocumentState.cancelled: 'cancelled',
};

const _$StoredCopyStateEnumMap = {
  StoredCopyState.pending: 'pending',
  StoredCopyState.ready: 'ready',
};
