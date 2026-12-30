// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'desk_answer.dart';
import 'desk_item.dart';
import 'document_number.dart';
import 'plan_phase.dart';
import 'plan_state.dart';
import 'plan_total.dart';

part 'desk_plan.g.dart';

@JsonSerializable()
class DeskPlan {
  const DeskPlan({
    required this.answered,
    required this.answersVersion,
    required this.branchId,
    required this.dentistMemberId,
    required this.dentistName,
    required this.documentId,
    required this.id,
    required this.items,
    required this.name,
    required this.offerNumber,
    required this.phases,
    required this.state,
    required this.validUntil,
    this.totals,
  });

  factory DeskPlan.fromJson(Map<String, Object?> json) =>
      _$DeskPlanFromJson(json);

  @JsonKey(includeIfNull: true)
  final DeskAnswer? answered;
  final int answersVersion;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final String? dentistMemberId;
  final String dentistName;
  final String documentId;
  final String id;
  final List<DeskItem> items;
  final String name;
  final DocumentNumber offerNumber;
  final List<PlanPhase> phases;
  final PlanState state;
  @JsonKey(includeIfNull: false)
  final List<PlanTotal>? totals;
  final String validUntil;

  Map<String, Object?> toJson() => _$DeskPlanToJson(this);
}
