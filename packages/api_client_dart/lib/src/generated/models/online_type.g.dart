// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'online_type.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OnlineType _$OnlineTypeFromJson(Map<String, dynamic> json) => OnlineType(
  bring: json['bring'] as String?,
  id: json['id'] as String,
  minutes: (json['minutes'] as num).toInt(),
  name: json['name'] as String,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$OnlineTypeToJson(OnlineType instance) =>
    <String, dynamic>{
      'bring': instance.bring,
      'id': instance.id,
      'minutes': instance.minutes,
      'name': instance.name,
      'version': instance.version,
    };
