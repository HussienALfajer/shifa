// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'history_reviewed.g.dart';

@JsonSerializable()
class HistoryReviewed {
  const HistoryReviewed({required this.byName, required this.onValue});

  factory HistoryReviewed.fromJson(Map<String, Object?> json) =>
      _$HistoryReviewedFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;

  Map<String, Object?> toJson() => _$HistoryReviewedToJson(this);
}
