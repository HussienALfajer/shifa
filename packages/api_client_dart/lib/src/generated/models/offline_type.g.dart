// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_type.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineType _$OfflineTypeFromJson(Map<String, dynamic> json) => OfflineType(
  durationMinutes: (json['durationMinutes'] as num).toInt(),
  id: json['id'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$OfflineTypeToJson(OfflineType instance) =>
    <String, dynamic>{
      'durationMinutes': instance.durationMinutes,
      'id': instance.id,
      'name': instance.name,
    };
