// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'document_number.dart';

part 'replaced_document.g.dart';

@JsonSerializable()
class ReplacedDocument {
  const ReplacedDocument({required this.documentId, required this.number});

  factory ReplacedDocument.fromJson(Map<String, Object?> json) =>
      _$ReplacedDocumentFromJson(json);

  final String documentId;
  final DocumentNumber number;

  Map<String, Object?> toJson() => _$ReplacedDocumentToJson(this);
}
