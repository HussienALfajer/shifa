// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_blocked.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarBlocked _$CalendarBlockedFromJson(Map<String, dynamic> json) =>
    CalendarBlocked(
      end: json['end'] as String,
      kind: $enumDecode(_$CalendarBlockedKindEnumMap, json['kind']),
      reason: json['reason'] as String?,
      start: json['start'] as WallTime,
    );

Map<String, dynamic> _$CalendarBlockedToJson(CalendarBlocked instance) =>
    <String, dynamic>{
      'end': instance.end,
      'kind': instance.kind,
      'reason': instance.reason,
      'start': instance.start,
    };

const _$CalendarBlockedKindEnumMap = {
  CalendarBlockedKind.leave: 'leave',
  CalendarBlockedKind.closure: 'closure',
};
