// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'booking_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BookingQueue _$BookingQueueFromJson(Map<String, dynamic> json) => BookingQueue(
  date: json['date'] as PublicDay,
  expectedAt: DateTime.parse(json['expectedAt'] as String),
  number: (json['number'] as num).toInt(),
  shiftId: json['shiftId'] as WallTime,
);

Map<String, dynamic> _$BookingQueueToJson(BookingQueue instance) =>
    <String, dynamic>{
      'date': instance.date,
      'expectedAt': instance.expectedAt.toIso8601String(),
      'number': instance.number,
      'shiftId': instance.shiftId,
    };
