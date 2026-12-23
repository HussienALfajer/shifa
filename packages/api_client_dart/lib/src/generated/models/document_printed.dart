// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'document_printed.g.dart';

@JsonSerializable()
class DocumentPrinted {
  const DocumentPrinted({required this.count, required this.firstAt});

  factory DocumentPrinted.fromJson(Map<String, Object?> json) =>
      _$DocumentPrintedFromJson(json);

  final int count;
  final DateTime firstAt;

  Map<String, Object?> toJson() => _$DocumentPrintedToJson(this);
}
