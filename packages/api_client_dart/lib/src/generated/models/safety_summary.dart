// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_record_state.dart';
import 'unchecked_line.dart';

part 'safety_summary.g.dart';

@JsonSerializable()
class SafetySummary {
  const SafetySummary({
    required this.agentsUnknown,
    required this.allergyState,
    required this.compared,
    required this.namesOnly,
    required this.unchecked,
  });

  factory SafetySummary.fromJson(Map<String, Object?> json) =>
      _$SafetySummaryFromJson(json);

  final List<String> agentsUnknown;
  final AllergyRecordState allergyState;
  final List<String> compared;
  final bool namesOnly;
  final List<UncheckedLine> unchecked;

  Map<String, Object?> toJson() => _$SafetySummaryToJson(this);
}
