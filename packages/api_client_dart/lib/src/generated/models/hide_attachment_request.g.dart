// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hide_attachment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HideAttachmentRequest _$HideAttachmentRequestFromJson(
  Map<String, dynamic> json,
) => HideAttachmentRequest(
  reason: $enumDecode(_$HideReasonEnumMap, json['reason']),
  note: json['note'] as String?,
);

Map<String, dynamic> _$HideAttachmentRequestToJson(
  HideAttachmentRequest instance,
) => <String, dynamic>{'note': ?instance.note, 'reason': instance.reason};

const _$HideReasonEnumMap = {
  HideReason.otherPatient: 'other_patient',
  HideReason.duplicate: 'duplicate',
  HideReason.unreadable: 'unreadable',
  HideReason.other: 'other',
};
