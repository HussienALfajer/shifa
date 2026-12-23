// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'file_type.dart';
import 'signing_previews.dart';

part 'uploaded_file.g.dart';

@JsonSerializable()
class UploadedFile {
  const UploadedFile({
    required this.fileId,
    required this.hasThumbnail,
    required this.height,
    required this.mime,
    required this.pages,
    required this.size,
    required this.width,
    this.previews,
  });

  factory UploadedFile.fromJson(Map<String, Object?> json) =>
      _$UploadedFileFromJson(json);

  final String fileId;
  final bool hasThumbnail;
  @JsonKey(includeIfNull: true)
  final int? height;
  final FileType mime;
  @JsonKey(includeIfNull: true)
  final int? pages;
  @JsonKey(includeIfNull: false)
  final SigningPreviews? previews;
  final int size;
  @JsonKey(includeIfNull: true)
  final int? width;

  Map<String, Object?> toJson() => _$UploadedFileToJson(this);
}
