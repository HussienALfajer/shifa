// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_queue_number.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarQueueNumber _$CalendarQueueNumberFromJson(Map<String, dynamic> json) =>
    CalendarQueueNumber(
      appointmentId: json['appointmentId'] as String,
      expectedAt: DateTime.parse(json['expectedAt'] as String),
      number: (json['number'] as num).toInt(),
      overbooked: json['overbooked'] as bool,
      patientName: json['patientName'] as String,
    );

Map<String, dynamic> _$CalendarQueueNumberToJson(
  CalendarQueueNumber instance,
) => <String, dynamic>{
  'appointmentId': instance.appointmentId,
  'expectedAt': instance.expectedAt.toIso8601String(),
  'number': instance.number,
  'overbooked': instance.overbooked,
  'patientName': instance.patientName,
};
