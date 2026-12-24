// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_day.dart';
import 'public_full.dart';
import 'wall_time.dart';

part 'public_queue.g.dart';

@JsonSerializable()
class PublicQueue {
  const PublicQueue({
    required this.date,
    required this.expectedAt,
    required this.full,
    required this.nextNumber,
    required this.now,
    required this.openUntil,
    required this.shiftId,
  });

  factory PublicQueue.fromJson(Map<String, Object?> json) =>
      _$PublicQueueFromJson(json);

  final PublicDay date;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  @JsonKey(includeIfNull: true)
  final PublicFull? full;
  @JsonKey(includeIfNull: true)
  final int? nextNumber;
  @JsonKey(includeIfNull: true)
  final int? now;
  final DateTime openUntil;
  final WallTime shiftId;

  Map<String, Object?> toJson() => _$PublicQueueToJson(this);
}
