// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_exception_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleExceptionList _$ScheduleExceptionListFromJson(
  Map<String, dynamic> json,
) => ScheduleExceptionList(
  items: (json['items'] as List<dynamic>)
      .map((e) => ScheduleException.fromJson(e as Map<String, dynamic>))
      .toList(),
  timeZone: json['timeZone'] as String,
  total: (json['total'] as num).toInt(),
);

Map<String, dynamic> _$ScheduleExceptionListToJson(
  ScheduleExceptionList instance,
) => <String, dynamic>{
  'items': instance.items,
  'timeZone': instance.timeZone,
  'total': instance.total,
};
