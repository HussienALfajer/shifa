// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_room.g.dart';

@JsonSerializable()
class OfflineRoom {
  const OfflineRoom({
    required this.id,
    required this.name,
    required this.phraseKey,
  });

  factory OfflineRoom.fromJson(Map<String, Object?> json) =>
      _$OfflineRoomFromJson(json);

  final String id;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phraseKey;

  Map<String, Object?> toJson() => _$OfflineRoomToJson(this);
}
