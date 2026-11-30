// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_week.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleWeek _$ScheduleWeekFromJson(Map<String, dynamic> json) => ScheduleWeek(
  effectiveFrom: json['effectiveFrom'] as String,
  effectiveUntil: json['effectiveUntil'] as String?,
  shifts: (json['shifts'] as List<dynamic>)
      .map((e) => WeeklyShift.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ScheduleWeekToJson(ScheduleWeek instance) =>
    <String, dynamic>{
      'effectiveFrom': instance.effectiveFrom,
      'effectiveUntil': instance.effectiveUntil,
      'shifts': instance.shifts,
    };
