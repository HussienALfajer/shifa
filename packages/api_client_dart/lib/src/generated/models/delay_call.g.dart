// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delay_call.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DelayCall _$DelayCallFromJson(Map<String, dynamic> json) => DelayCall(
  appointmentId: json['appointmentId'] as String,
  name: json['name'] as String,
  phone: json['phone'] as String?,
  startsAt: DateTime.parse(json['startsAt'] as String),
);

Map<String, dynamic> _$DelayCallToJson(DelayCall instance) => <String, dynamic>{
  'appointmentId': instance.appointmentId,
  'name': instance.name,
  'phone': instance.phone,
  'startsAt': instance.startsAt.toIso8601String(),
};
