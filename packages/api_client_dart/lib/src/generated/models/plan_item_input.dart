// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_input.dart';
import 'plan_choice.dart';

part 'plan_item_input.g.dart';

@JsonSerializable()
class PlanItemInput {
  const PlanItemInput({
    required this.choice,
    required this.discount,
    required this.id,
    required this.phase,
    required this.recordIds,
    required this.serviceId,
    this.again,
    this.count,
  });

  factory PlanItemInput.fromJson(Map<String, Object?> json) =>
      _$PlanItemInputFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? again;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  @JsonKey(includeIfNull: false)
  final int? count;
  @JsonKey(includeIfNull: true)
  final DiscountInput? discount;
  final String id;
  final int phase;
  final List<String> recordIds;
  final String serviceId;

  Map<String, Object?> toJson() => _$PlanItemInputToJson(this);
}
