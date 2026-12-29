// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'released_attachment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReleasedAttachment _$ReleasedAttachmentFromJson(Map<String, dynamic> json) =>
    ReleasedAttachment(
      afterSigning: json['afterSigning'] as bool,
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$ClinicalActionEnumMap, e))
          .toList(),
      fileName: json['fileName'] as String?,
      fromFileNumber: (json['fromFileNumber'] as num?)?.toInt(),
      height: (json['height'] as num?)?.toInt(),
      hidden: json['hidden'] == null
          ? null
          : AttachmentHidden.fromJson(json['hidden'] as Map<String, dynamic>),
      id: json['id'] as String,
      mime: $enumDecode(_$FileTypeEnumMap, json['mime']),
      pages: (json['pages'] as num?)?.toInt(),
      paperDate: json['paperDate'] as String,
      release: Release.fromJson(json['release'] as Map<String, dynamic>),
      size: (json['size'] as num).toInt(),
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
      type: $enumDecode(_$AttachmentTypeEnumMap, json['type']),
      uploadedAt: DateTime.parse(json['uploadedAt'] as String),
      uploadedBy: AttachmentUploader.fromJson(
        json['uploadedBy'] as Map<String, dynamic>,
      ),
      version: (json['version'] as num).toInt(),
      visitId: json['visitId'] as String?,
      width: (json['width'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ReleasedAttachmentToJson(ReleasedAttachment instance) =>
    <String, dynamic>{
      'afterSigning': instance.afterSigning,
      'allowed': instance.allowed,
      'fileName': instance.fileName,
      'fromFileNumber': instance.fromFileNumber,
      'height': instance.height,
      'hidden': instance.hidden,
      'id': instance.id,
      'mime': instance.mime,
      'pages': instance.pages,
      'paperDate': instance.paperDate,
      'release': instance.release,
      'size': instance.size,
      'teeth': instance.teeth,
      'type': instance.type,
      'uploadedAt': instance.uploadedAt.toIso8601String(),
      'uploadedBy': instance.uploadedBy,
      'version': instance.version,
      'visitId': instance.visitId,
      'width': instance.width,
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

const _$FileTypeEnumMap = {
  FileType.undefined0: 'image/jpeg',
  FileType.undefined1: 'image/png',
  FileType.undefined2: 'image/webp',
  FileType.undefined3: 'application/pdf',
};

const _$AttachmentTypeEnumMap = {
  AttachmentType.labResult: 'lab_result',
  AttachmentType.outsideReport: 'outside_report',
  AttachmentType.filmPhoto: 'film_photo',
  AttachmentType.photo: 'photo',
  AttachmentType.other: 'other',
};
