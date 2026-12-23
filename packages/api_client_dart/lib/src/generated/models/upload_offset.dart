// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'upload_offset.g.dart';

@JsonSerializable()
class UploadOffset {
  const UploadOffset({required this.offset});

  factory UploadOffset.fromJson(Map<String, Object?> json) =>
      _$UploadOffsetFromJson(json);

  final int offset;

  Map<String, Object?> toJson() => _$UploadOffsetToJson(this);
}
