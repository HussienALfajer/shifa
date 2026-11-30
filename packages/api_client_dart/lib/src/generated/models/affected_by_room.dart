// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'affected_by_room.g.dart';

@JsonSerializable()
class AffectedByRoom {
  const AffectedByRoom({
    required this.count,
    required this.name,
    required this.roomId,
  });

  factory AffectedByRoom.fromJson(Map<String, Object?> json) =>
      _$AffectedByRoomFromJson(json);

  final int count;
  final String name;
  final String roomId;

  Map<String, Object?> toJson() => _$AffectedByRoomToJson(this);
}
