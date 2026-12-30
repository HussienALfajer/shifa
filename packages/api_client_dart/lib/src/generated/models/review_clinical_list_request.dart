// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'reviewer_profession.dart';
import 'reviewer_role.dart';

part 'review_clinical_list_request.g.dart';

@JsonSerializable()
class ReviewClinicalListRequest {
  const ReviewClinicalListRequest({
    required this.reviewedOn,
    required this.reviewerName,
    this.note,
    this.profession,
    this.reviewerRole,
  });

  factory ReviewClinicalListRequest.fromJson(Map<String, Object?> json) =>
      _$ReviewClinicalListRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: false)
  final ReviewerProfession? profession;
  final String reviewedOn;
  final String reviewerName;
  @JsonKey(includeIfNull: false)
  final ReviewerRole? reviewerRole;

  Map<String, Object?> toJson() => _$ReviewClinicalListRequestToJson(this);
}
