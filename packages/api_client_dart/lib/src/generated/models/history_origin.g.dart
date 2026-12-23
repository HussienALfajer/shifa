// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_origin.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryOrigin _$HistoryOriginFromJson(Map<String, dynamic> json) =>
    HistoryOrigin(
      fileNumber: (json['fileNumber'] as num?)?.toInt(),
      recordedAt: DateTime.parse(json['recordedAt'] as String),
      recordedByName: json['recordedByName'] as String?,
      source: $enumDecode(_$HistorySourceEnumMap, json['source']),
    );

Map<String, dynamic> _$HistoryOriginToJson(HistoryOrigin instance) =>
    <String, dynamic>{
      'fileNumber': instance.fileNumber,
      'recordedAt': instance.recordedAt.toIso8601String(),
      'recordedByName': instance.recordedByName,
      'source': instance.source,
    };

const _$HistorySourceEnumMap = {
  HistorySource.clinic: 'clinic',
  HistorySource.selfReported: 'self_reported',
};
