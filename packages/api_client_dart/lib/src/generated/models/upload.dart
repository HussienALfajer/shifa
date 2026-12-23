// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'upload.g.dart';

@JsonSerializable()
class Upload {
  const Upload({
    required this.chunkSize,
    required this.expiresAt,
    required this.offset,
    required this.size,
    required this.uploadId,
  });

  factory Upload.fromJson(Map<String, Object?> json) => _$UploadFromJson(json);

  final int chunkSize;
  final DateTime expiresAt;
  final int offset;
  final int size;
  final String uploadId;

  Map<String, Object?> toJson() => _$UploadToJson(this);
}
