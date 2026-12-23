// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_alerts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAlerts _$PatientAlertsFromJson(Map<String, dynamic> json) =>
    PatientAlerts(
      alerts: (json['alerts'] as List<dynamic>)
          .map((e) => AlertChip.fromJson(e as Map<String, dynamic>))
          .toList(),
      patient: PatientHead.fromJson(json['patient'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PatientAlertsToJson(PatientAlerts instance) =>
    <String, dynamic>{'alerts': instance.alerts, 'patient': instance.patient};
