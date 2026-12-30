// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'review_end_how.dart';

part 'review_ended.g.dart';

@JsonSerializable()
class ReviewEnded {
  const ReviewEnded({
    required this.at,
    required this.byName,
    required this.how,
  });

  factory ReviewEnded.fromJson(Map<String, Object?> json) =>
      _$ReviewEndedFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final ReviewEndHow how;

  Map<String, Object?> toJson() => _$ReviewEndedToJson(this);
}
