// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'commission_doctor.dart';

part 'commission_rules.g.dart';

@JsonSerializable()
class CommissionRules {
  const CommissionRules({required this.doctors});

  factory CommissionRules.fromJson(Map<String, Object?> json) =>
      _$CommissionRulesFromJson(json);

  final List<CommissionDoctor> doctors;

  Map<String, Object?> toJson() => _$CommissionRulesToJson(this);
}
