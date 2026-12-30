// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_item_charged_by.dart';

part 'plan_item_charged.g.dart';

@JsonSerializable()
class PlanItemCharged {
  const PlanItemCharged({required this.by, required this.invoiceId});

  factory PlanItemCharged.fromJson(Map<String, Object?> json) =>
      _$PlanItemChargedFromJson(json);

  final PlanItemChargedBy by;
  final String invoiceId;

  Map<String, Object?> toJson() => _$PlanItemChargedToJson(this);
}
