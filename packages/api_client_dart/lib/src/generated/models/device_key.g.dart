// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'device_key.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeviceKey _$DeviceKeyFromJson(Map<String, dynamic> json) => DeviceKey(
  key: json['key'] as String,
  tenantId: json['tenantId'] as String,
  userId: json['userId'] as String,
);

Map<String, dynamic> _$DeviceKeyToJson(DeviceKey instance) => <String, dynamic>{
  'key': instance.key,
  'tenantId': instance.tenantId,
  'userId': instance.userId,
};
