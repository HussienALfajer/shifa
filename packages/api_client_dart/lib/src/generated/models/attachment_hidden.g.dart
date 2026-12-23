// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attachment_hidden.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttachmentHidden _$AttachmentHiddenFromJson(Map<String, dynamic> json) =>
    AttachmentHidden(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String,
      note: json['note'] as String?,
      reason: $enumDecode(_$HideReasonEnumMap, json['reason']),
    );

Map<String, dynamic> _$AttachmentHiddenToJson(AttachmentHidden instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'note': instance.note,
      'reason': instance.reason,
    };

const _$HideReasonEnumMap = {
  HideReason.otherPatient: 'other_patient',
  HideReason.duplicate: 'duplicate',
  HideReason.unreadable: 'unreadable',
  HideReason.other: 'other',
};
