// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'review_clinical_list_request.g.dart';

@JsonSerializable()
class ReviewClinicalListRequest {
  const ReviewClinicalListRequest({
    required this.reviewedOn,
    required this.reviewerName,
    this.note,
  });

  factory ReviewClinicalListRequest.fromJson(Map<String, Object?> json) =>
      _$ReviewClinicalListRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? note;
  final DateTime reviewedOn;
  final String reviewerName;

  Map<String, Object?> toJson() => _$ReviewClinicalListRequestToJson(this);
}
