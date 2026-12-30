// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_reason_code.dart';
import 'plan_action.dart';
import 'plan_answer_row.dart';
import 'plan_dentist.dart';
import 'plan_draft.dart';
import 'plan_item.dart';
import 'plan_offer.dart';
import 'plan_phase.dart';
import 'plan_release.dart';
import 'plan_state.dart';
import 'plan_stopped.dart';
import 'plan_total.dart';
import 'plan_total_discount.dart';

part 'dental_plan.g.dart';

@JsonSerializable()
class DentalPlan {
  const DentalPlan({
    required this.allowed,
    required this.answers,
    required this.answersVersion,
    required this.app,
    required this.branchId,
    required this.dentist,
    required this.discountReasonCode,
    required this.draftOf,
    required this.id,
    required this.items,
    required this.name,
    required this.offer,
    required this.phases,
    required this.renewal,
    required this.state,
    required this.stopped,
    required this.version,
    this.totalDiscounts,
    this.totals,
  });

  factory DentalPlan.fromJson(Map<String, Object?> json) =>
      _$DentalPlanFromJson(json);

  final List<PlanAction> allowed;
  final List<PlanAnswerRow> answers;
  final int answersVersion;
  final PlanRelease app;
  final String branchId;
  final PlanDentist dentist;
  @JsonKey(includeIfNull: true)
  final DiscountReasonCode? discountReasonCode;
  @JsonKey(includeIfNull: true)
  final PlanDraft? draftOf;
  final String id;
  final List<PlanItem> items;
  final String name;
  @JsonKey(includeIfNull: true)
  final PlanOffer? offer;
  final List<PlanPhase> phases;
  @JsonKey(includeIfNull: true)
  final PlanDraft? renewal;
  final PlanState state;
  @JsonKey(includeIfNull: true)
  final PlanStopped? stopped;
  @JsonKey(includeIfNull: false)
  final List<PlanTotalDiscount>? totalDiscounts;
  @JsonKey(includeIfNull: false)
  final List<PlanTotal>? totals;
  final int version;

  Map<String, Object?> toJson() => _$DentalPlanToJson(this);
}
