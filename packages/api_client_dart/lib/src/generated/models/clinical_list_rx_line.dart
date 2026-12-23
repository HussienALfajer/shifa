// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dose.dart';
import 'drug_form.dart';

part 'clinical_list_rx_line.g.dart';

@JsonSerializable()
class ClinicalListRxLine {
  const ClinicalListRxLine({
    required this.dose,
    required this.drugId,
    required this.drugName,
    required this.form,
    required this.note,
  });

  factory ClinicalListRxLine.fromJson(Map<String, Object?> json) =>
      _$ClinicalListRxLineFromJson(json);

  final Dose dose;
  final String drugId;
  final String drugName;
  final DrugForm form;
  @JsonKey(includeIfNull: true)
  final String? note;

  Map<String, Object?> toJson() => _$ClinicalListRxLineToJson(this);
}
