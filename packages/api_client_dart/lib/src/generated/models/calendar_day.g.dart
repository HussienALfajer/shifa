// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_day.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarDay _$CalendarDayFromJson(Map<String, dynamic> json) => CalendarDay(
  closure: json['closure'] == null
      ? null
      : CalendarClosure.fromJson(json['closure'] as Map<String, dynamic>),
  date: json['date'] as String,
  doctors: (json['doctors'] as List<dynamic>)
      .map((e) => CalendarDoctor.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasAnySchedule: json['hasAnySchedule'] as bool,
  holds: (json['holds'] as List<dynamic>)
      .map((e) => OnlineHold.fromJson(e as Map<String, dynamic>))
      .toList(),
  needsMovingCount: (json['needsMovingCount'] as num?)?.toInt(),
  rooms: (json['rooms'] as List<dynamic>)
      .map((e) => CalendarRoom.fromJson(e as Map<String, dynamic>))
      .toList(),
  scope: $enumDecode(_$CalendarScopeEnumMap, json['scope']),
  timeZone: json['timeZone'] as String,
  today: json['today'] as bool,
);

Map<String, dynamic> _$CalendarDayToJson(CalendarDay instance) =>
    <String, dynamic>{
      'closure': instance.closure,
      'date': instance.date,
      'doctors': instance.doctors,
      'hasAnySchedule': instance.hasAnySchedule,
      'holds': instance.holds,
      'needsMovingCount': instance.needsMovingCount,
      'rooms': instance.rooms,
      'scope': instance.scope,
      'timeZone': instance.timeZone,
      'today': instance.today,
    };

const _$CalendarScopeEnumMap = {
  CalendarScope.all: 'all',
  CalendarScope.own: 'own',
};
