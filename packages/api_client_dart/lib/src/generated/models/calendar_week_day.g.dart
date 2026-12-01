// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_week_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarWeekDay _$CalendarWeekDayFromJson(Map<String, dynamic> json) =>
    CalendarWeekDay(
      appointments: (json['appointments'] as List<dynamic>)
          .map((e) => CalendarCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      blocked: (json['blocked'] as List<dynamic>)
          .map((e) => CalendarBlocked.fromJson(e as Map<String, dynamic>))
          .toList(),
      date: json['date'] as String,
      queues: (json['queues'] as List<dynamic>)
          .map((e) => CalendarQueue.fromJson(e as Map<String, dynamic>))
          .toList(),
      shifts: (json['shifts'] as List<dynamic>)
          .map((e) => CalendarShift.fromJson(e as Map<String, dynamic>))
          .toList(),
      today: json['today'] as bool,
    );

Map<String, dynamic> _$CalendarWeekDayToJson(CalendarWeekDay instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'blocked': instance.blocked,
      'date': instance.date,
      'queues': instance.queues,
      'shifts': instance.shifts,
      'today': instance.today,
    };
