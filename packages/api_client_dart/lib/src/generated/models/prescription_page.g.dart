// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'prescription_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrescriptionPage _$PrescriptionPageFromJson(Map<String, dynamic> json) =>
    PrescriptionPage(
      alerts: (json['alerts'] as List<dynamic>)
          .map((e) => AlertChip.fromJson(e as Map<String, dynamic>))
          .toList(),
      lastWeight: json['lastWeight'] == null
          ? null
          : LastWeight.fromJson(json['lastWeight'] as Map<String, dynamic>),
      patient: PatientHead.fromJson(json['patient'] as Map<String, dynamic>),
      prescription: Prescription.fromJson(
        json['prescription'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$PrescriptionPageToJson(PrescriptionPage instance) =>
    <String, dynamic>{
      'alerts': instance.alerts,
      'lastWeight': instance.lastWeight,
      'patient': instance.patient,
      'prescription': instance.prescription,
    };
