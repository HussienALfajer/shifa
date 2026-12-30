// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'device_returned.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeviceReturned _$DeviceReturnedFromJson(Map<String, dynamic> json) =>
    DeviceReturned(
      consentId: json['consentId'] as String?,
      patientId: json['patientId'] as String?,
    );

Map<String, dynamic> _$DeviceReturnedToJson(DeviceReturned instance) =>
    <String, dynamic>{
      'consentId': instance.consentId,
      'patientId': instance.patientId,
    };
