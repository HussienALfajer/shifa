// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_type.dart';
import 'tagged_teeth.dart';

part 'change_attachment_request.g.dart';

@JsonSerializable()
class ChangeAttachmentRequest {
  const ChangeAttachmentRequest({
    required this.expectVersion,
    this.paperDate,
    this.teeth,
    this.type,
    this.visitId,
  });

  factory ChangeAttachmentRequest.fromJson(Map<String, Object?> json) =>
      _$ChangeAttachmentRequestFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? paperDate;
  @JsonKey(includeIfNull: false)
  final TaggedTeeth? teeth;
  @JsonKey(includeIfNull: false)
  final AttachmentType? type;
  @JsonKey(includeIfNull: false)
  final String? visitId;

  Map<String, Object?> toJson() => _$ChangeAttachmentRequestToJson(this);
}
