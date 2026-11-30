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
    required this.id,
    required this.kind,
    required this.name,
    required this.order,
    required this.typeNames,
    required this.updatedAt,
  });

  factory Room.fromJson(Map<String, Object?> json) => _$RoomFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? archivedAt;
  final String branchId;
  final String id;
  final RoomKind kind;
  final String name;
  final int order;
  final List<String> typeNames;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$RoomToJson(this);
}
