// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_day.dart';
import 'wall_time.dart';

part 'hold_queue.g.dart';

@JsonSerializable()
class HoldQueue {
  const HoldQueue({required this.date, required this.shiftId});

  factory HoldQueue.fromJson(Map<String, Object?> json) =>
      _$HoldQueueFromJson(json);

  final PublicDay date;
  final WallTime shiftId;

  Map<String, Object?> toJson() => _$HoldQueueToJson(this);
}
