// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_mime.dart';

part 'paper_file.g.dart';

@JsonSerializable()
class PaperFile {
  const PaperFile({
    required this.bytes,
    required this.canShare,
    required this.mime,
    required this.sha256,
  });

  factory PaperFile.fromJson(Map<String, Object?> json) =>
      _$PaperFileFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? bytes;
  final bool canShare;
  final PaperMime mime;
  @JsonKey(includeIfNull: true)
  final String? sha256;

  Map<String, Object?> toJson() => _$PaperFileToJson(this);
}
