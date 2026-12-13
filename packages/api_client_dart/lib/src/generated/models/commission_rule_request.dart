// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'lab_mode.dart';

part 'commission_rule_request.g.dart';

@JsonSerializable()
class CommissionRuleRequest {
  const CommissionRuleRequest({
    required this.effectiveFrom,
    required this.lab,
    required this.memberId,
    required this.pct,
    this.labPct,
  });

  factory CommissionRuleRequest.fromJson(Map<String, Object?> json) =>
      _$CommissionRuleRequestFromJson(json);

  final String effectiveFrom;
  final LabMode lab;
  @JsonKey(includeIfNull: false)
  final String? labPct;
  final String memberId;
  final String pct;

  Map<String, Object?> toJson() => _$CommissionRuleRequestToJson(this);
}
