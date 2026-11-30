// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_queue_fill.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarQueueFill _$CalendarQueueFillFromJson(Map<String, dynamic> json) =>
    CalendarQueueFill(
      capacity: (json['capacity'] as num).toInt(),
      taken: (json['taken'] as num).toInt(),
    );

Map<String, dynamic> _$CalendarQueueFillToJson(CalendarQueueFill instance) =>
    <String, dynamic>{'capacity': instance.capacity, 'taken': instance.taken};
