// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'voice_phrase_group.dart';

part 'voice_phrase.g.dart';

@JsonSerializable()
class VoicePhrase {
  const VoicePhrase({
    required this.group,
    required this.key,
    required this.text,
  });

  factory VoicePhrase.fromJson(Map<String, Object?> json) =>
      _$VoicePhraseFromJson(json);

  final VoicePhraseGroup group;
  final String key;
  final String text;

  Map<String, Object?> toJson() => _$VoicePhraseToJson(this);
}
