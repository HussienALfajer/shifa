// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dental_plan.dart';
import 'desk_plan.dart';
import 'invoice_reduction.dart';
import 'receipt.dart';

part 'plan_stopped_charged.g.dart';

@JsonSerializable()
class PlanStoppedCharged {
  const PlanStoppedCharged({
    required this.desk,
    required this.plan,
    required this.receipts,
    required this.reductions,
  });

  factory PlanStoppedCharged.fromJson(Map<String, Object?> json) =>
      _$PlanStoppedChargedFromJson(json);

  @JsonKey(includeIfNull: true)
  final DeskPlan? desk;
  @JsonKey(includeIfNull: true)
  final DentalPlan? plan;
  final List<Receipt> receipts;
  final List<InvoiceReduction> reductions;

  Map<String, Object?> toJson() => _$PlanStoppedChargedToJson(this);
}
