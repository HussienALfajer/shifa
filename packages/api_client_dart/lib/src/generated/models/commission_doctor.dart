// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'commission_rule.dart';
import 'money.dart';
import 'statement_month.dart';

part 'commission_doctor.g.dart';

@JsonSerializable()
class CommissionDoctor {
  const CommissionDoctor({
    required this.approvedThrough,
    required this.branchNames,
    required this.collectedSinceJoin,
    required this.current,
    required this.earliestFrom,
    required this.history,
    required this.joinedAt,
    required this.memberId,
    required this.name,
    required this.specialty,
  });

  factory CommissionDoctor.fromJson(Map<String, Object?> json) =>
      _$CommissionDoctorFromJson(json);

  @JsonKey(includeIfNull: true)
  final StatementMonth? approvedThrough;
  final List<String> branchNames;
  final List<Money> collectedSinceJoin;
  @JsonKey(includeIfNull: true)
  final CommissionRule? current;
  final String earliestFrom;
  final List<CommissionRule> history;
  final String joinedAt;
  final String memberId;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? specialty;

  Map<String, Object?> toJson() => _$CommissionDoctorToJson(this);
}
