// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'play_list_clip.g.dart';

@JsonSerializable()
class PlayListClip {
  const PlayListClip({required this.ms, required this.sha256});

  factory PlayListClip.fromJson(Map<String, Object?> json) =>
      _$PlayListClipFromJson(json);

  final int ms;
  final String sha256;

  Map<String, Object?> toJson() => _$PlayListClipToJson(this);
}
