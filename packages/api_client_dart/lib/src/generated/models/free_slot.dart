// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'free_slot.g.dart';

@JsonSerializable()
class FreeSlot {
  const FreeSlot({
    required this.freeRoomIds,
    required this.shiftId,
    required this.start,
    this.taken,
  });

  factory FreeSlot.fromJson(Map<String, Object?> json) =>
      _$FreeSlotFromJson(json);

  final List<String> freeRoomIds;
  final WallTime shiftId;
  final DateTime start;
  @JsonKey(includeIfNull: false)
  final bool? taken;

  Map<String, Object?> toJson() => _$FreeSlotToJson(this);
}
