// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dental_in_note.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentalInNote _$DentalInNoteFromJson(Map<String, dynamic> json) => DentalInNote(
  linkId: json['linkId'] as String,
  recordId: json['recordId'] as String,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$DentalInNoteToJson(DentalInNote instance) =>
    <String, dynamic>{
      'linkId': instance.linkId,
      'recordId': instance.recordId,
      'version': instance.version,
    };
