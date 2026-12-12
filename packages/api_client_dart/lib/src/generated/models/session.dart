// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'session_approval.dart';
import 'session_currency.dart';
import 'session_member.dart';
import 'session_state.dart';

part 'session.g.dart';

@JsonSerializable()
class Session {
  const Session({
    required this.approval,
    required this.branchDay,
    required this.branchId,
    required this.closedAt,
    required this.countedAt,
    required this.deviceLabel,
    required this.id,
    required this.member,
    required this.openedAt,
    required this.perCurrency,
    required this.receiptCount,
    required this.remindedAt,
    required this.roundingTotal,
    required this.state,
    required this.version,
    this.nonCash,
  });

  factory Session.fromJson(Map<String, Object?> json) =>
      _$SessionFromJson(json);

  @JsonKey(includeIfNull: true)
  final SessionApproval? approval;
  final String branchDay;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final DateTime? closedAt;
  @JsonKey(includeIfNull: true)
  final DateTime? countedAt;
  @JsonKey(includeIfNull: true)
  final String? deviceLabel;
  final String id;
  final SessionMember member;
  @JsonKey(includeIfNull: false)
  final Money? nonCash;
  final DateTime openedAt;
  final List<SessionCurrency> perCurrency;
  final int receiptCount;
  @JsonKey(includeIfNull: true)
  final DateTime? remindedAt;
  final Money roundingTotal;
  final SessionState state;
  final int version;

  Map<String, Object?> toJson() => _$SessionToJson(this);
}
