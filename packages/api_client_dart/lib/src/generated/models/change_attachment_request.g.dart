// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_attachment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeAttachmentRequest _$ChangeAttachmentRequestFromJson(
  Map<String, dynamic> json,
) => ChangeAttachmentRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  paperDate: json['paperDate'] as String?,
  teeth: (json['teeth'] as List<dynamic>?)
      ?.map((e) => (e as num).toInt())
      .toList(),
  type: $enumDecodeNullable(_$AttachmentTypeEnumMap, json['type']),
  visitId: json['visitId'] as String?,
);

Map<String, dynamic> _$ChangeAttachmentRequestToJson(
  ChangeAttachmentRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'paperDate': ?instance.paperDate,
  'teeth': ?instance.teeth,
  'type': ?instance.type,
  'visitId': ?instance.visitId,
};

const _$AttachmentTypeEnumMap = {
  AttachmentType.labResult: 'lab_result',
  AttachmentType.outsideReport: 'outside_report',
  AttachmentType.filmPhoto: 'film_photo',
  AttachmentType.photo: 'photo',
  AttachmentType.other: 'other',
};
