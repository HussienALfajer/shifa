// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice.dart';

part 'plan_agreed.g.dart';

@JsonSerializable()
class PlanAgreed {
  const PlanAgreed({required this.invoices});

  factory PlanAgreed.fromJson(Map<String, Object?> json) =>
      _$PlanAgreedFromJson(json);

  final List<Invoice> invoices;

  Map<String, Object?> toJson() => _$PlanAgreedToJson(this);
}
