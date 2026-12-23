// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'vital_name.dart';

part 'vital_outside_limits.g.dart';

@JsonSerializable()
class VitalOutsideLimits {
  const VitalOutsideLimits({
    required this.max,
    required this.min,
    required this.name,
  });

  factory VitalOutsideLimits.fromJson(Map<String, Object?> json) =>
      _$VitalOutsideLimitsFromJson(json);

  final String max;
  final String min;
  final VitalName name;

  Map<String, Object?> toJson() => _$VitalOutsideLimitsToJson(this);
}
