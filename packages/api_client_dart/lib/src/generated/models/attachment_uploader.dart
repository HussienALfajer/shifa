// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'attachment_uploader.g.dart';

@JsonSerializable()
class AttachmentUploader {
  const AttachmentUploader({required this.memberId, required this.name});

  factory AttachmentUploader.fromJson(Map<String, Object?> json) =>
      _$AttachmentUploaderFromJson(json);

  final String memberId;
  final String name;

  Map<String, Object?> toJson() => _$AttachmentUploaderToJson(this);
}
