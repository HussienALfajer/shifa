// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'already_decided.dart';
import 'place_check_state.dart';
import 'place_details.dart';

part 'place_review.g.dart';

@JsonSerializable()
class PlaceReview {
  const PlaceReview({
    required this.after,
    required this.before,
    required this.branch,
    required this.changedAt,
    required this.changedBy,
    required this.city,
    required this.clinic,
    required this.decided,
    required this.id,
    required this.note,
    required this.state,
    required this.version,
  });

  factory PlaceReview.fromJson(Map<String, Object?> json) =>
      _$PlaceReviewFromJson(json);

  final PlaceDetails after;
  @JsonKey(includeIfNull: true)
  final PlaceDetails? before;
  final String branch;
  final DateTime changedAt;
  @JsonKey(includeIfNull: true)
  final String? changedBy;
  @JsonKey(includeIfNull: true)
  final String? city;
  final String clinic;
  @JsonKey(includeIfNull: true)
  final AlreadyDecided? decided;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? note;
  final PlaceCheckState state;
  final int version;

  Map<String, Object?> toJson() => _$PlaceReviewToJson(this);
}
