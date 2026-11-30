// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_occurrence.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueOccurrence _$QueueOccurrenceFromJson(Map<String, dynamic> json) =>
    QueueOccurrence(
      capacity: (json['capacity'] as num).toInt(),
      date: json['date'] as String,
      end: json['end'] as WallTime,
      nextExpectedAt: DateTime.parse(json['nextExpectedAt'] as String),
      nextNumber: (json['nextNumber'] as num).toInt(),
      shiftId: json['shiftId'] as WallTime,
      start: json['start'] as WallTime,
      taken: (json['taken'] as num).toInt(),
    );

Map<String, dynamic> _$QueueOccurrenceToJson(QueueOccurrence instance) =>
    <String, dynamic>{
      'capacity': instance.capacity,
      'date': instance.date,
      'end': instance.end,
      'nextExpectedAt': instance.nextExpectedAt.toIso8601String(),
      'nextNumber': instance.nextNumber,
      'shiftId': instance.shiftId,
      'start': instance.start,
      'taken': instance.taken,
    };
