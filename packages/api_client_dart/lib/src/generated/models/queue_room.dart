// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_room_source.dart';

part 'queue_room.g.dart';

@JsonSerializable()
class QueueRoom {
  const QueueRoom({required this.id, required this.name, required this.source});

  factory QueueRoom.fromJson(Map<String, Object?> json) =>
      _$QueueRoomFromJson(json);

  final String id;
  final String name;
  final QueueRoomSource source;

  Map<String, Object?> toJson() => _$QueueRoomToJson(this);
}
