// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'lab_mode.dart';

part 'commission_rule.g.dart';

@JsonSerializable()
class CommissionRule {
  const CommissionRule({
    required this.at,
    required this.byName,
    required this.effectiveFrom,
    required this.lab,
    required this.labPct,
    required this.pct,
  });

  factory CommissionRule.fromJson(Map<String, Object?> json) =>
      _$CommissionRuleFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final String effectiveFrom;
  final LabMode lab;
  @JsonKey(includeIfNull: true)
  final String? labPct;
  final String pct;

  Map<String, Object?> toJson() => _$CommissionRuleToJson(this);
}
