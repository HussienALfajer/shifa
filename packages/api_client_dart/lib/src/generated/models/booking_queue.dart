// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_day.dart';
import 'wall_time.dart';

part 'booking_queue.g.dart';

@JsonSerializable()
class BookingQueue {
  const BookingQueue({
    required this.date,
    required this.expectedAt,
    required this.number,
    required this.shiftId,
  });

  factory BookingQueue.fromJson(Map<String, Object?> json) =>
      _$BookingQueueFromJson(json);

  final PublicDay date;
  final DateTime expectedAt;
  final int number;
  final WallTime shiftId;

  Map<String, Object?> toJson() => _$BookingQueueToJson(this);
}
