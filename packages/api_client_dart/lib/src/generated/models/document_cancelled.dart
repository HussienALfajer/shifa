// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_cancel_reason.dart';

part 'document_cancelled.g.dart';

@JsonSerializable()
class DocumentCancelled {
  const DocumentCancelled({
    required this.at,
    required this.note,
    required this.reasonKey,
  });

  factory DocumentCancelled.fromJson(Map<String, Object?> json) =>
      _$DocumentCancelledFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? note;
  final DocumentCancelReason reasonKey;

  Map<String, Object?> toJson() => _$DocumentCancelledToJson(this);
}
