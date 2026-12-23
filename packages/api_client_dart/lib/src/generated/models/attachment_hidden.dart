// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'hide_reason.dart';

part 'attachment_hidden.g.dart';

@JsonSerializable()
class AttachmentHidden {
  const AttachmentHidden({
    required this.at,
    required this.byName,
    required this.note,
    required this.reason,
  });

  factory AttachmentHidden.fromJson(Map<String, Object?> json) =>
      _$AttachmentHiddenFromJson(json);

  final DateTime at;
  final String byName;
  @JsonKey(includeIfNull: true)
  final String? note;
  final HideReason reason;

  Map<String, Object?> toJson() => _$AttachmentHiddenToJson(this);
}
