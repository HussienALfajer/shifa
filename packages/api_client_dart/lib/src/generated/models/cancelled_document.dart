// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_head.dart';

part 'cancelled_document.g.dart';

@JsonSerializable()
class CancelledDocument {
  const CancelledDocument({required this.document, required this.draftId});

  factory CancelledDocument.fromJson(Map<String, Object?> json) =>
      _$CancelledDocumentFromJson(json);

  final DocumentHead document;
  @JsonKey(includeIfNull: true)
  final String? draftId;

  Map<String, Object?> toJson() => _$CancelledDocumentToJson(this);
}
