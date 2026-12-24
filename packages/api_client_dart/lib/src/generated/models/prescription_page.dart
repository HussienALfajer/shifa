// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'alert_chip.dart';
import 'last_weight.dart';
import 'patient_head.dart';
import 'prescription.dart';

part 'prescription_page.g.dart';

@JsonSerializable()
class PrescriptionPage {
  const PrescriptionPage({
    required this.alerts,
    required this.lastWeight,
    required this.patient,
    required this.prescription,
  });

  factory PrescriptionPage.fromJson(Map<String, Object?> json) =>
      _$PrescriptionPageFromJson(json);

  final List<AlertChip> alerts;
  @JsonKey(includeIfNull: true)
  final LastWeight? lastWeight;
  final PatientHead patient;
  final Prescription prescription;

  Map<String, Object?> toJson() => _$PrescriptionPageToJson(this);
}
