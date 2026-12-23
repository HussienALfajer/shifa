// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_list_review.g.dart';

@JsonSerializable()
class ClinicalListReview {
  const ClinicalListReview({
    required this.note,
    required this.reviewedOn,
    required this.reviewerName,
  });

  factory ClinicalListReview.fromJson(Map<String, Object?> json) =>
      _$ClinicalListReviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? note;
  final DateTime reviewedOn;
  final String reviewerName;

  Map<String, Object?> toJson() => _$ClinicalListReviewToJson(this);
}
