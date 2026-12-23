// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_platform_ranges.g.dart';

@JsonSerializable()
class ClinicalPlatformRanges {
  const ClinicalPlatformRanges({
    required this.hidden,
    required this.newVersion,
    required this.reviewedByName,
    required this.reviewedOn,
    required this.version,
  });

  factory ClinicalPlatformRanges.fromJson(Map<String, Object?> json) =>
      _$ClinicalPlatformRangesFromJson(json);

  final bool hidden;
  @JsonKey(includeIfNull: true)
  final String? newVersion;
  @JsonKey(includeIfNull: true)
  final String? reviewedByName;
  @JsonKey(includeIfNull: true)
  final String? reviewedOn;
  final String version;

  Map<String, Object?> toJson() => _$ClinicalPlatformRangesToJson(this);
}
