// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_span.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveSpan _$LeaveSpanFromJson(Map<String, dynamic> json) => LeaveSpan(
  days: (json['days'] as num).toInt(),
  firstDayAfter: json['firstDayAfter'] as String,
  from: json['from'] as String,
  to: json['to'] as String,
);

Map<String, dynamic> _$LeaveSpanToJson(LeaveSpan instance) => <String, dynamic>{
  'days': instance.days,
  'firstDayAfter': instance.firstDayAfter,
  'from': instance.from,
  'to': instance.to,
};
