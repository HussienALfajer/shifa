// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_cancel_reason.dart';

part 'cancel_document_request.g.dart';

@JsonSerializable()
class CancelDocumentRequest {
  const CancelDocumentRequest({
    required this.commandId,
    required this.endMedications,
    required this.note,
    required this.reasonKey,
    required this.replace,
  });

  factory CancelDocumentRequest.fromJson(Map<String, Object?> json) =>
      _$CancelDocumentRequestFromJson(json);

  final String commandId;
  final bool endMedications;
  @JsonKey(includeIfNull: true)
  final String? note;
  final DocumentCancelReason reasonKey;
  final bool replace;

  Map<String, Object?> toJson() => _$CancelDocumentRequestToJson(this);
}
