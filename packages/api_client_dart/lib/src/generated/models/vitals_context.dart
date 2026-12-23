// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'age_band.dart';
import 'vital_context_range.dart';
import 'vital_limit.dart';
import 'vitals_previous.dart';

part 'vitals_context.g.dart';

@JsonSerializable()
class VitalsContext {
  const VitalsContext({
    required this.ageBand,
    required this.bmiFormulaVersion,
    required this.limits,
    required this.previous,
    required this.ranges,
  });

  factory VitalsContext.fromJson(Map<String, Object?> json) =>
      _$VitalsContextFromJson(json);

  final AgeBand ageBand;
  final int bmiFormulaVersion;
  final List<VitalLimit> limits;
  final List<VitalsPrevious> previous;
  final List<VitalContextRange> ranges;

  Map<String, Object?> toJson() => _$VitalsContextToJson(this);
}
