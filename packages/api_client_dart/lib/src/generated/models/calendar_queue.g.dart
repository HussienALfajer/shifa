// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarQueue _$CalendarQueueFromJson(Map<String, dynamic> json) =>
    CalendarQueue(
      capacity: (json['capacity'] as num).toInt(),
      end: json['end'] as String,
      numbers: (json['numbers'] as List<dynamic>)
          .map((e) => CalendarQueueNumber.fromJson(e as Map<String, dynamic>))
          .toList(),
      start: json['start'] as WallTime,
      taken: (json['taken'] as num).toInt(),
    );

Map<String, dynamic> _$CalendarQueueToJson(CalendarQueue instance) =>
    <String, dynamic>{
      'capacity': instance.capacity,
      'end': instance.end,
      'numbers': instance.numbers,
      'start': instance.start,
      'taken': instance.taken,
    };
