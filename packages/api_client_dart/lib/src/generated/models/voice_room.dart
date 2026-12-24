// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_room_ref.dart';

part 'voice_room.g.dart';

@JsonSerializable()
class VoiceRoom {
  const VoiceRoom({
    required this.doctorName,
    required this.name,
    required this.phraseKey,
    required this.renamedFrom,
    required this.roomId,
    required this.sharedWith,
    required this.suggestedKey,
  });

  factory VoiceRoom.fromJson(Map<String, Object?> json) =>
      _$VoiceRoomFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? doctorName;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? phraseKey;
  @JsonKey(includeIfNull: true)
  final String? renamedFrom;
  final String roomId;
  final List<VoiceRoomRef> sharedWith;
  @JsonKey(includeIfNull: true)
  final String? suggestedKey;

  Map<String, Object?> toJson() => _$VoiceRoomToJson(this);
}
