// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'commission_rule.dart';
import 'money.dart';
import 'statement_action.dart';
import 'statement_month.dart';
import 'statement_state.dart';

part 'statement_head.g.dart';

@JsonSerializable()
class StatementHead {
  const StatementHead({
    required this.active,
    required this.allowed,
    required this.blockedBy,
    required this.collected,
    required this.memberId,
    required this.month,
    required this.name,
    required this.paid,
    required this.remaining,
    required this.rule,
    required this.share,
    required this.state,
    required this.version,
  });

  factory StatementHead.fromJson(Map<String, Object?> json) =>
      _$StatementHeadFromJson(json);

  final bool active;
  final List<StatementAction> allowed;
  @JsonKey(includeIfNull: true)
  final StatementMonth? blockedBy;
  final Money collected;
  final String memberId;
  final StatementMonth month;
  final String name;
  @JsonKey(includeIfNull: true)
  final Money? paid;
  @JsonKey(includeIfNull: true)
  final Money? remaining;
  @JsonKey(includeIfNull: true)
  final CommissionRule? rule;
  final Money share;
  final StatementState state;
  final int version;

  Map<String, Object?> toJson() => _$StatementHeadToJson(this);
}
