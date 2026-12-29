// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'mouth_area.dart';
import 'plan_choice.dart';
import 'tooth_number.dart';
import 'treatment_per.dart';

part 'paper_treatment.g.dart';

@JsonSerializable()
class PaperTreatment {
  const PaperTreatment({
    required this.accepted,
    required this.area,
    required this.choice,
    required this.count,
    required this.discount,
    required this.name,
    required this.net,
    required this.per,
    required this.phase,
    required this.teeth,
    required this.unitPrice,
  });

  factory PaperTreatment.fromJson(Map<String, Object?> json) =>
      _$PaperTreatmentFromJson(json);

  final bool accepted;
  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  @JsonKey(includeIfNull: true)
  final PlanChoice? choice;
  final int count;
  final Money discount;
  final String name;
  final Money net;
  final TreatmentPer per;
  final int phase;
  final List<ToothNumber> teeth;
  final Money unitPrice;

  Map<String, Object?> toJson() => _$PaperTreatmentToJson(this);
}
