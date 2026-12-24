// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_voice_room.g.dart';

@JsonSerializable()
class SaveVoiceRoom {
  const SaveVoiceRoom({required this.phraseKey, required this.roomId});

  factory SaveVoiceRoom.fromJson(Map<String, Object?> json) =>
      _$SaveVoiceRoomFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? phraseKey;
  final String roomId;

  Map<String, Object?> toJson() => _$SaveVoiceRoomToJson(this);
}
