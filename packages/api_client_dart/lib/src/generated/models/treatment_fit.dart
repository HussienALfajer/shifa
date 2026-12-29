// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_detail.dart';
import 'tooth_item.dart';

part 'treatment_fit.g.dart';

@JsonSerializable()
class TreatmentFit {
  const TreatmentFit({required this.details, required this.item});

  factory TreatmentFit.fromJson(Map<String, Object?> json) =>
      _$TreatmentFitFromJson(json);

  final List<ToothDetail> details;
  final ToothItem item;

  Map<String, Object?> toJson() => _$TreatmentFitToJson(this);
}
