// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'commission_rule.dart';
import 'money.dart';
import 'payout.dart';
import 'statement_action.dart';
import 'statement_adjustment.dart';
import 'statement_approval.dart';
import 'statement_checks.dart';
import 'statement_ladder.dart';
import 'statement_line.dart';
import 'statement_month.dart';
import 'statement_state.dart';

part 'statement.g.dart';

@JsonSerializable()
class Statement {
  const Statement({
    required this.active,
    required this.adjustments,
    required this.allowed,
    required this.approval,
    required this.blockedBy,
    required this.checks,
    required this.collected,
    required this.ladder,
    required this.lineCount,
    required this.lines,
    required this.liveForDoctor,
    required this.memberId,
    required this.month,
    required this.name,
    required this.nextCursor,
    required this.paid,
    required this.payouts,
    required this.remaining,
    required this.rule,
    required this.rules,
    required this.share,
    required this.state,
    required this.version,
  });

  factory Statement.fromJson(Map<String, Object?> json) =>
      _$StatementFromJson(json);

  final bool active;
  final List<StatementAdjustment> adjustments;
  final List<StatementAction> allowed;
  @JsonKey(includeIfNull: true)
  final StatementApproval? approval;
  @JsonKey(includeIfNull: true)
  final StatementMonth? blockedBy;
  @JsonKey(includeIfNull: true)
  final StatementChecks? checks;
  final Money collected;
  final StatementLadder ladder;
  final int lineCount;
  final List<StatementLine> lines;
  final bool liveForDoctor;
  final String memberId;
  final StatementMonth month;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  @JsonKey(includeIfNull: true)
  final Money? paid;
  @JsonKey(includeIfNull: true)
  final List<Payout>? payouts;
  @JsonKey(includeIfNull: true)
  final Money? remaining;
  @JsonKey(includeIfNull: true)
  final CommissionRule? rule;
  final List<CommissionRule> rules;
  final Money share;
  final StatementState state;
  final int version;

  Map<String, Object?> toJson() => _$StatementToJson(this);
}
