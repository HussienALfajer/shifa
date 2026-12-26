// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_chart_field.dart';

part 'merge_dropped_field.g.dart';

@JsonSerializable()
class MergeDroppedField {
  const MergeDroppedField({required this.keep, required this.other});

  factory MergeDroppedField.fromJson(Map<String, Object?> json) =>
      _$MergeDroppedFieldFromJson(json);

  final PatientChartField keep;
  final PatientChartField other;

  Map<String, Object?> toJson() => _$MergeDroppedFieldToJson(this);
}
