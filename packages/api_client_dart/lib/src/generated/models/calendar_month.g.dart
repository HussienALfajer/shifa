// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_month.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarMonth _$CalendarMonthFromJson(Map<String, dynamic> json) =>
    CalendarMonth(
      days: (json['days'] as List<dynamic>)
          .map((e) => CalendarMonthDay.fromJson(e as Map<String, dynamic>))
          .toList(),
      timeZone: json['timeZone'] as String,
    );

Map<String, dynamic> _$CalendarMonthToJson(CalendarMonth instance) =>
    <String, dynamic>{'days': instance.days, 'timeZone': instance.timeZone};
