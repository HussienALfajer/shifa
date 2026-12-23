// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'ranged_vital.dart';
import 'vital_range_source.dart';

part 'vital_context_range.g.dart';

@JsonSerializable()
class VitalContextRange {
  const VitalContextRange({
    required this.high,
    required this.low,
    required this.source,
    required this.vital,
  });

  factory VitalContextRange.fromJson(Map<String, Object?> json) =>
      _$VitalContextRangeFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? high;
  @JsonKey(includeIfNull: true)
  final String? low;
  final VitalRangeSource source;
  final RangedVital vital;

  Map<String, Object?> toJson() => _$VitalContextRangeToJson(this);
}
