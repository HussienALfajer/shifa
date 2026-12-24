// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_pack_version.dart';

part 'voice_pack_in_use.g.dart';

@JsonSerializable()
class VoicePackInUse {
  const VoicePackInUse({required this.version});

  factory VoicePackInUse.fromJson(Map<String, Object?> json) =>
      _$VoicePackInUseFromJson(json);

  final VoicePackVersion version;

  Map<String, Object?> toJson() => _$VoicePackInUseToJson(this);
}
