// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_copy.dart';
import 'tooth_version.dart';

part 'teeth_copy_preview.g.dart';

@JsonSerializable()
class TeethCopyPreview {
  const TeethCopyPreview({required this.copy, required this.versions});

  factory TeethCopyPreview.fromJson(Map<String, Object?> json) =>
      _$TeethCopyPreviewFromJson(json);

  final MouthCopy copy;
  final List<ToothVersion> versions;

  Map<String, Object?> toJson() => _$TeethCopyPreviewToJson(this);
}
