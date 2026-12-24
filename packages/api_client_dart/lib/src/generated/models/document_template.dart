// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'document_template.g.dart';

@JsonSerializable()
class DocumentTemplate {
  const DocumentTemplate({required this.url, required this.version});

  factory DocumentTemplate.fromJson(Map<String, Object?> json) =>
      _$DocumentTemplateFromJson(json);

  final String url;
  final int version;

  Map<String, Object?> toJson() => _$DocumentTemplateToJson(this);
}
