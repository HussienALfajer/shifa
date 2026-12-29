// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_type.dart';
import 'tagged_teeth.dart';

part 'attach_request.g.dart';

@JsonSerializable()
class AttachRequest {
  const AttachRequest({
    required this.commandId,
    required this.fileId,
    required this.paperDate,
    required this.type,
    this.teeth,
    this.visitId,
  });

  factory AttachRequest.fromJson(Map<String, Object?> json) =>
      _$AttachRequestFromJson(json);

  final String commandId;
  final String fileId;
  final String paperDate;
  @JsonKey(includeIfNull: false)
  final TaggedTeeth? teeth;
  final AttachmentType type;
  @JsonKey(includeIfNull: false)
  final String? visitId;

  Map<String, Object?> toJson() => _$AttachRequestToJson(this);
}
