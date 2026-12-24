// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delay_person.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DelayPerson _$DelayPersonFromJson(Map<String, dynamic> json) => DelayPerson(
  appointmentId: json['appointmentId'] as String,
  name: json['name'] as String?,
  startsAt: DateTime.parse(json['startsAt'] as String),
  way: $enumDecode(_$DelayWayEnumMap, json['way']),
);

Map<String, dynamic> _$DelayPersonToJson(DelayPerson instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'name': instance.name,
      'startsAt': instance.startsAt.toIso8601String(),
      'way': instance.way,
    };

const _$DelayWayEnumMap = {
  DelayWay.automatic: 'automatic',
  DelayWay.manual: 'manual',
  DelayWay.call: 'call',
};
