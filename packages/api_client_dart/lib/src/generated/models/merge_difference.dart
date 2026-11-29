// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'merge_field.dart';

part 'merge_difference.g.dart';

@JsonSerializable()
class MergeDifference {
  const MergeDifference({
    required this.field,
    required this.keepValue,
    required this.otherValue,
    this.keepEstimated,
    this.otherEstimated,
  });

  factory MergeDifference.fromJson(Map<String, Object?> json) =>
      _$MergeDifferenceFromJson(json);

  final MergeField field;
  @JsonKey(includeIfNull: false)
  final bool? keepEstimated;
  @JsonKey(includeIfNull: true)
  final String? keepValue;
  @JsonKey(includeIfNull: false)
  final bool? otherEstimated;
  @JsonKey(includeIfNull: true)
  final String? otherValue;

  Map<String, Object?> toJson() => _$MergeDifferenceToJson(this);
}
