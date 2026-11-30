// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'free_time_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreeTimeDay _$FreeTimeDayFromJson(Map<String, dynamic> json) => FreeTimeDay(
  date: json['date'] as String,
  queues: (json['queues'] as List<dynamic>)
      .map((e) => QueueOccurrence.fromJson(e as Map<String, dynamic>))
      .toList(),
  shifts: (json['shifts'] as List<dynamic>)
      .map((e) => FreeTimeShift.fromJson(e as Map<String, dynamic>))
      .toList(),
  slots: (json['slots'] as List<dynamic>)
      .map((e) => FreeSlot.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$FreeTimeDayToJson(FreeTimeDay instance) =>
    <String, dynamic>{
      'date': instance.date,
      'queues': instance.queues,
      'shifts': instance.shifts,
      'slots': instance.slots,
    };
