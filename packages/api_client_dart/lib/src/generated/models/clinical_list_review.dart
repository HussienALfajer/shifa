// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'reviewer_profession.dart';
import 'reviewer_role.dart';

part 'clinical_list_review.g.dart';

@JsonSerializable()
class ClinicalListReview {
  const ClinicalListReview({
    required this.note,
    required this.profession,
    required this.reviewedOn,
    required this.reviewerName,
    required this.reviewerRole,
  });

  factory ClinicalListReview.fromJson(Map<String, Object?> json) =>
      _$ClinicalListReviewFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final ReviewerProfession? profession;
  final String reviewedOn;
  final String reviewerName;
  @JsonKey(includeIfNull: true)
  final ReviewerRole? reviewerRole;

  Map<String, Object?> toJson() => _$ClinicalListReviewToJson(this);
}
