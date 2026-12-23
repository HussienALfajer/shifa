// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_platform_ranges.dart';
import 'clinical_range.dart';
import 'clinical_range_limit.dart';

part 'clinical_settings.g.dart';

@JsonSerializable()
class ClinicalSettings {
  const ClinicalSettings({
    required this.limits,
    required this.platform,
    required this.ranges,
    required this.unsignedAfterHours,
    required this.version,
  });

  factory ClinicalSettings.fromJson(Map<String, Object?> json) =>
      _$ClinicalSettingsFromJson(json);

  final List<ClinicalRangeLimit> limits;
  final ClinicalPlatformRanges platform;
  final List<ClinicalRange> ranges;
  final int unsignedAfterHours;
  final int version;

  Map<String, Object?> toJson() => _$ClinicalSettingsToJson(this);
}
