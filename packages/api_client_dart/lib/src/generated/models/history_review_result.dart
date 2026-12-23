// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'history_reviewed.dart';

part 'history_review_result.g.dart';

@JsonSerializable()
class HistoryReviewResult {
  const HistoryReviewResult({required this.reviewed});

  factory HistoryReviewResult.fromJson(Map<String, Object?> json) =>
      _$HistoryReviewResultFromJson(json);

  final HistoryReviewed reviewed;

  Map<String, Object?> toJson() => _$HistoryReviewResultToJson(this);
}
