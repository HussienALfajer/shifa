// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_kind.dart';

part 'returned_paper.g.dart';

@JsonSerializable()
class ReturnedPaper {
  const ReturnedPaper({required this.kind, required this.note});

  factory ReturnedPaper.fromJson(Map<String, Object?> json) =>
      _$ReturnedPaperFromJson(json);

  final PaperKind kind;
  final String note;

  Map<String, Object?> toJson() => _$ReturnedPaperToJson(this);
}
