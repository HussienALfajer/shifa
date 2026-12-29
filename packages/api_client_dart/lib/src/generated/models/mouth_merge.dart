// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'mouth_merge.g.dart';

@JsonSerializable()
class MouthMerge {
  const MouthMerge({
    required this.kept,
    required this.lastEventId,
    required this.other,
  });

  factory MouthMerge.fromJson(Map<String, Object?> json) =>
      _$MouthMergeFromJson(json);

  final List<String> kept;
  final String lastEventId;
  final List<String> other;

  Map<String, Object?> toJson() => _$MouthMergeToJson(this);
}
