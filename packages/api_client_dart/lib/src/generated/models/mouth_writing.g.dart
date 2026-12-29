// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_writing.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthWriting _$MouthWritingFromJson(Map<String, dynamic> json) => MouthWriting(
  by: $enumDecode(_$ToothWriterEnumMap, json['by']),
  day: json['day'] as String,
  visitId: json['visitId'] as String,
);

Map<String, dynamic> _$MouthWritingToJson(MouthWriting instance) =>
    <String, dynamic>{
      'by': instance.by,
      'day': instance.day,
      'visitId': instance.visitId,
    };

const _$ToothWriterEnumMap = {
  ToothWriter.dentist: 'dentist',
  ToothWriter.assistant: 'assistant',
};
