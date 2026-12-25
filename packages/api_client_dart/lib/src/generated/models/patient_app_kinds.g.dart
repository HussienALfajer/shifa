// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_app_kinds.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAppKinds _$PatientAppKindsFromJson(Map<String, dynamic> json) =>
    PatientAppKinds(
      medicalReport: json['medicalReport'] as bool,
      prescription: json['prescription'] as bool,
      referral: json['referral'] as bool,
      sickLeave: json['sickLeave'] as bool,
    );

Map<String, dynamic> _$PatientAppKindsToJson(PatientAppKinds instance) =>
    <String, dynamic>{
      'medicalReport': instance.medicalReport,
      'prescription': instance.prescription,
      'referral': instance.referral,
      'sickLeave': instance.sickLeave,
    };
