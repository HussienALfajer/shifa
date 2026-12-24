// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_voice_screen.g.dart';

@JsonSerializable()
class SaveVoiceScreen {
  const SaveVoiceScreen({
    required this.correction,
    required this.screenId,
    required this.speaks,
  });

  factory SaveVoiceScreen.fromJson(Map<String, Object?> json) =>
      _$SaveVoiceScreenFromJson(json);

  final int correction;
  @JsonKey(includeIfNull: true)
  final String? screenId;
  final bool speaks;

  Map<String, Object?> toJson() => _$SaveVoiceScreenToJson(this);
}
