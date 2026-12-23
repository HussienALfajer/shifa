// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'alert_chip.dart';
import 'patient_head.dart';

part 'patient_alerts.g.dart';

@JsonSerializable()
class PatientAlerts {
  const PatientAlerts({required this.alerts, required this.patient});

  factory PatientAlerts.fromJson(Map<String, Object?> json) =>
      _$PatientAlertsFromJson(json);

  final List<AlertChip> alerts;
  final PatientHead patient;

  Map<String, Object?> toJson() => _$PatientAlertsToJson(this);
}
