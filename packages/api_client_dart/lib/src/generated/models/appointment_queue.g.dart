// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentQueue _$AppointmentQueueFromJson(Map<String, dynamic> json) =>
    AppointmentQueue(
      expectedAt: DateTime.parse(json['expectedAt'] as String),
      number: (json['number'] as num).toInt(),
      shiftEnd: DateTime.parse(json['shiftEnd'] as String),
      shiftStart: DateTime.parse(json['shiftStart'] as String),
    );

Map<String, dynamic> _$AppointmentQueueToJson(AppointmentQueue instance) =>
    <String, dynamic>{
      'expectedAt': instance.expectedAt.toIso8601String(),
      'number': instance.number,
      'shiftEnd': instance.shiftEnd.toIso8601String(),
      'shiftStart': instance.shiftStart.toIso8601String(),
    };
