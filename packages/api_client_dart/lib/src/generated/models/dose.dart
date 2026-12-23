// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose_duration.dart';
import 'dose_frequency.dart';
import 'dose_timing.dart';
import 'dose_unit.dart';

part 'dose.g.dart';

@JsonSerializable()
class Dose {
  const Dose({
    required this.amount,
    required this.asNeeded,
    required this.duration,
    required this.frequency,
    required this.timing,
    required this.unit,
  });

  factory Dose.fromJson(Map<String, Object?> json) => _$DoseFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? amount;
  final bool asNeeded;
  @JsonKey(includeIfNull: true)
  final DoseDuration? duration;
  @JsonKey(includeIfNull: true)
  final DoseFrequency? frequency;
  @JsonKey(includeIfNull: true)
  final DoseTiming? timing;
  @JsonKey(includeIfNull: true)
  final DoseUnit? unit;

  Map<String, Object?> toJson() => _$DoseToJson(this);
}
