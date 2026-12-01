// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_week.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarWeek _$CalendarWeekFromJson(Map<String, dynamic> json) => CalendarWeek(
  days: (json['days'] as List<dynamic>)
      .map((e) => CalendarWeekDay.fromJson(e as Map<String, dynamic>))
      .toList(),
  needsMovingCount: (json['needsMovingCount'] as num?)?.toInt(),
  scope: $enumDecode(_$CalendarScopeEnumMap, json['scope']),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$CalendarWeekToJson(CalendarWeek instance) =>
    <String, dynamic>{
      'days': instance.days,
      'needsMovingCount': instance.needsMovingCount,
      'scope': instance.scope,
      'timeZone': instance.timeZone,
    };

const _$CalendarScopeEnumMap = {
  CalendarScope.all: 'all',
  CalendarScope.own: 'own',
};
