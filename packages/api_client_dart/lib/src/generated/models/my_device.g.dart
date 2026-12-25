// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_device.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyDevice _$MyDeviceFromJson(Map<String, dynamic> json) => MyDevice(
  current: json['current'] as bool,
  id: json['id'] as String,
  lastUsedAt: DateTime.parse(json['lastUsedAt'] as String),
  model: json['model'] as String?,
);

Map<String, dynamic> _$MyDeviceToJson(MyDevice instance) => <String, dynamic>{
  'current': instance.current,
  'id': instance.id,
  'lastUsedAt': instance.lastUsedAt.toIso8601String(),
  'model': instance.model,
};
