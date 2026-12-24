// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'voice_room_ref.g.dart';

@JsonSerializable()
class VoiceRoomRef {
  const VoiceRoomRef({required this.name, required this.roomId});

  factory VoiceRoomRef.fromJson(Map<String, Object?> json) =>
      _$VoiceRoomRefFromJson(json);

  final String name;
  final String roomId;

  Map<String, Object?> toJson() => _$VoiceRoomRefToJson(this);
}
