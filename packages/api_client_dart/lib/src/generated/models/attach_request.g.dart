// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attach_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttachRequest _$AttachRequestFromJson(Map<String, dynamic> json) =>
    AttachRequest(
      commandId: json['commandId'] as String,
      fileId: json['fileId'] as String,
      paperDate: json['paperDate'] as String,
      type: $enumDecode(_$AttachmentTypeEnumMap, json['type']),
      teeth: (json['teeth'] as List<dynamic>?)
          ?.map((e) => (e as num).toInt())
          .toList(),
      visitId: json['visitId'] as String?,
    );

Map<String, dynamic> _$AttachRequestToJson(AttachRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'fileId': instance.fileId,
      'paperDate': instance.paperDate,
      'teeth': ?instance.teeth,
      'type': instance.type,
      'visitId': ?instance.visitId,
    };

const _$AttachmentTypeEnumMap = {
  AttachmentType.labResult: 'lab_result',
  AttachmentType.outsideReport: 'outside_report',
  AttachmentType.filmPhoto: 'film_photo',
  AttachmentType.photo: 'photo',
  AttachmentType.other: 'other',
};
