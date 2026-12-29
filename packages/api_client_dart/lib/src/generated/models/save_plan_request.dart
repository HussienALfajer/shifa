// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_reason_code.dart';
import 'plan_draft_phase.dart';
import 'plan_item_input.dart';
import 'plan_total_discount.dart';

part 'save_plan_request.g.dart';

@JsonSerializable()
class SavePlanRequest {
  const SavePlanRequest({
    required this.commandId,
    required this.discountReasonCode,
    required this.expectVersion,
    required this.items,
    required this.name,
    required this.phases,
    required this.totalDiscounts,
  });

  factory SavePlanRequest.fromJson(Map<String, Object?> json) =>
      _$SavePlanRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: true)
  final DiscountReasonCode? discountReasonCode;
  final int expectVersion;
  final List<PlanItemInput> items;
  final String name;
  final List<PlanDraftPhase> phases;
  final List<PlanTotalDiscount> totalDiscounts;

  Map<String, Object?> toJson() => _$SavePlanRequestToJson(this);
}
