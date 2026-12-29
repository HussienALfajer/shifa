// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'noted_tooth_record.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NotedToothRecord _$NotedToothRecordFromJson(Map<String, dynamic> json) =>
    NotedToothRecord(
      recordId: json['recordId'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$NotedToothRecordToJson(NotedToothRecord instance) =>
    <String, dynamic>{
      'recordId': instance.recordId,
      'version': instance.version,
    };
