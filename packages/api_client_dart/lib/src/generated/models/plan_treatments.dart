// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_treatment.dart';

part 'plan_treatments.g.dart';

@JsonSerializable()
class PlanTreatments {
  const PlanTreatments({required this.items});

  factory PlanTreatments.fromJson(Map<String, Object?> json) =>
      _$PlanTreatmentsFromJson(json);

  final List<PlanTreatment> items;

  Map<String, Object?> toJson() => _$PlanTreatmentsToJson(this);
}
