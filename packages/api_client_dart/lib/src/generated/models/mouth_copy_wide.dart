// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_copy_wide_kind.dart';

part 'mouth_copy_wide.g.dart';

@JsonSerializable()
class MouthCopyWide {
  const MouthCopyWide({required this.kind, required this.text});

  factory MouthCopyWide.fromJson(Map<String, Object?> json) =>
      _$MouthCopyWideFromJson(json);

  final MouthCopyWideKind kind;
  final String text;

  Map<String, Object?> toJson() => _$MouthCopyWideToJson(this);
}
