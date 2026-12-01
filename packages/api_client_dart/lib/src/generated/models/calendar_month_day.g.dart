// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_month_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarMonthDay _$CalendarMonthDayFromJson(Map<String, dynamic> json) =>
    CalendarMonthDay(
      appointmentCount: (json['appointmentCount'] as num).toInt(),
      closure: json['closure'] == null
          ? null
          : CalendarClosure.fromJson(json['closure'] as Map<String, dynamic>),
      date: json['date'] as String,
      inMonth: json['inMonth'] as bool,
      leave: (json['leave'] as List<dynamic>)
          .map((e) => CalendarLeave.fromJson(e as Map<String, dynamic>))
          .toList(),
      off: json['off'] as bool,
      queueFill: json['queueFill'] == null
          ? null
          : CalendarQueueFill.fromJson(
              json['queueFill'] as Map<String, dynamic>,
            ),
      today: json['today'] as bool,
    );

Map<String, dynamic> _$CalendarMonthDayToJson(CalendarMonthDay instance) =>
    <String, dynamic>{
      'appointmentCount': instance.appointmentCount,
      'closure': instance.closure,
      'date': instance.date,
      'inMonth': instance.inMonth,
      'leave': instance.leave,
      'off': instance.off,
      'queueFill': instance.queueFill,
      'today': instance.today,
    };
