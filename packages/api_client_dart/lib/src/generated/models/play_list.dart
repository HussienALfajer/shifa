// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'play_list_clips.dart';

part 'play_list.g.dart';

@JsonSerializable()
class PlayList {
  const PlayList({required this.clips, required this.packVersion});

  factory PlayList.fromJson(Map<String, Object?> json) =>
      _$PlayListFromJson(json);

  final PlayListClips clips;
  final String packVersion;

  Map<String, Object?> toJson() => _$PlayListToJson(this);
}
