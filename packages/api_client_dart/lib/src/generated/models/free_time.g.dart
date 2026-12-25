// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'free_time.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FreeTime _$FreeTimeFromJson(Map<String, dynamic> json) => FreeTime(
  days: (json['days'] as List<dynamic>)
      .map((e) => FreeTimeDay.fromJson(e as Map<String, dynamic>))
      .toList(),
  earliest: json['earliest'] == null
      ? null
      : DateTime.parse(json['earliest'] as String),
  holds: (json['holds'] as List<dynamic>)
      .map((e) => OnlineHold.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextFreeDate: json['nextFreeDate'] as String?,
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$FreeTimeToJson(FreeTime instance) => <String, dynamic>{
  'days': instance.days,
  'earliest': instance.earliest?.toIso8601String(),
  'holds': instance.holds,
  'nextFreeDate': instance.nextFreeDate,
  'timeZone': instance.timeZone,
};
