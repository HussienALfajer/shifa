// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'room_kind.dart';

part 'room.g.dart';

@JsonSerializable()
class Room {
  const Room({
    required this.archivedAt,
    required this.branchId,
    required this.futureCount,
    required this.id,
    required this.kind,
    required this.name,
    required this.order,
    required this.todayCount,
    required this.typeNames,
    required this.updatedAt,
    this.movedToNeedsMoving,
  });

  factory Room.fromJson(Map<String, Object?> json) => _$RoomFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? archivedAt;
  final String branchId;
  final int futureCount;
  final String id;
  final RoomKind kind;
  @JsonKey(includeIfNull: false)
  final int? movedToNeedsMoving;
  final String name;
  final int order;
  final int todayCount;
  final List<String> typeNames;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$RoomToJson(this);
}
