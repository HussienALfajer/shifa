// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'document_print.g.dart';

@JsonSerializable()
class DocumentPrint {
  const DocumentPrint({
    required this.at,
    required this.byName,
    required this.copy,
  });

  factory DocumentPrint.fromJson(Map<String, Object?> json) =>
      _$DocumentPrintFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final bool copy;

  Map<String, Object?> toJson() => _$DocumentPrintToJson(this);
}
