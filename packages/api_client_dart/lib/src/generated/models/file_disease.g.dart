// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'file_disease.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FileDisease _$FileDiseaseFromJson(Map<String, dynamic> json) => FileDisease(
  historyItemId: json['historyItemId'] as String,
  name: json['name'] as String,
  sinceYear: (json['sinceYear'] as num?)?.toInt(),
  source: $enumDecode(_$HistorySourceEnumMap, json['source']),
);

Map<String, dynamic> _$FileDiseaseToJson(FileDisease instance) =>
    <String, dynamic>{
      'historyItemId': instance.historyItemId,
      'name': instance.name,
      'sinceYear': instance.sinceYear,
      'source': instance.source,
    };

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};
