// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'page_data.dart';
import 'page_images.dart';

part 'printed_document.g.dart';

@JsonSerializable()
class PrintedDocument {
  const PrintedDocument({
    required this.images,
    required this.page,
    required this.printedAt,
  });

  factory PrintedDocument.fromJson(Map<String, Object?> json) =>
      _$PrintedDocumentFromJson(json);

  final PageImages images;
  final PageData page;
  final DateTime printedAt;

  Map<String, Object?> toJson() => _$PrintedDocumentToJson(this);
}
