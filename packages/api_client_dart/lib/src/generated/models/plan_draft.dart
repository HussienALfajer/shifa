// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_reason_code.dart';
import 'plan_draft_phase.dart';
import 'plan_item.dart';
import 'plan_total.dart';
import 'plan_total_discount.dart';

part 'plan_draft.g.dart';

@JsonSerializable()
class PlanDraft {
  const PlanDraft({
    required this.discountReasonCode,
    required this.items,
    required this.phases,
    this.totalDiscounts,
    this.totals,
  });

  factory PlanDraft.fromJson(Map<String, Object?> json) =>
      _$PlanDraftFromJson(json);

  @JsonKey(includeIfNull: true)
  final DiscountReasonCode? discountReasonCode;
  final List<PlanItem> items;
  final List<PlanDraftPhase> phases;
  @JsonKey(includeIfNull: false)
  final List<PlanTotalDiscount>? totalDiscounts;
  @JsonKey(includeIfNull: false)
  final List<PlanTotal>? totals;

  Map<String, Object?> toJson() => _$PlanDraftToJson(this);
}
