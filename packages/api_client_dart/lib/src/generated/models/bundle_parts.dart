// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_diagnosis.dart';
import 'bundle_follow_up.dart';
import 'bundle_line.dart';

part 'bundle_parts.g.dart';

@JsonSerializable()
class BundleParts {
  const BundleParts({
    required this.advice,
    required this.diagnoses,
    required this.followUp,
    required this.lines,
  });

  factory BundleParts.fromJson(Map<String, Object?> json) =>
      _$BundlePartsFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? advice;
  final List<BundleDiagnosis> diagnoses;
  @JsonKey(includeIfNull: true)
  final BundleFollowUp? followUp;
  final List<BundleLine> lines;

  Map<String, Object?> toJson() => _$BundlePartsToJson(this);
}
