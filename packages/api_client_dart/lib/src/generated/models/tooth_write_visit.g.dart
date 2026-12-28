// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'tooth_write_visit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ToothWriteVisit _$ToothWriteVisitFromJson(Map<String, dynamic> json) =>
    ToothWriteVisit(
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      version: (json['version'] as num).toInt(),
      writtenOn: (json['writtenOn'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ToothWriteVisitToJson(ToothWriteVisit instance) =>
    <String, dynamic>{
      'updatedAt': instance.updatedAt.toIso8601String(),
      'version': instance.version,
      'writtenOn': instance.writtenOn,
    };
