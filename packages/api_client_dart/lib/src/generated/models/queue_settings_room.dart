// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_settings_room.g.dart';

@JsonSerializable()
class QueueSettingsRoom {
  const QueueSettingsRoom({required this.id, required this.name});

  factory QueueSettingsRoom.fromJson(Map<String, Object?> json) =>
      _$QueueSettingsRoomFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$QueueSettingsRoomToJson(this);
}
