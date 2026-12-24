// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_kind.dart';
import 'paper_state.dart';

part 'review_paper.g.dart';

@JsonSerializable()
class ReviewPaper {
  const ReviewPaper({
    required this.deleteAfter,
    required this.deletedAt,
    required this.id,
    required this.kind,
    required this.note,
    required this.pages,
    required this.state,
    required this.uploadedAt,
  });

  factory ReviewPaper.fromJson(Map<String, Object?> json) =>
      _$ReviewPaperFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? deleteAfter;
  @JsonKey(includeIfNull: true)
  final DateTime? deletedAt;
  final String id;
  final PaperKind kind;
  @JsonKey(includeIfNull: true)
  final String? note;
  final int pages;
  final PaperState state;
  final DateTime uploadedAt;

  Map<String, Object?> toJson() => _$ReviewPaperToJson(this);
}
