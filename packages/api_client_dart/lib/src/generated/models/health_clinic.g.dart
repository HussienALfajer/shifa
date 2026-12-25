// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'health_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HealthClinic _$HealthClinicFromJson(Map<String, dynamic> json) => HealthClinic(
  clinicId: json['clinicId'] as String,
  name: json['name'] as String,
  onValue: json['on'] as bool,
);

Map<String, dynamic> _$HealthClinicToJson(HealthClinic instance) =>
    <String, dynamic>{
      'clinicId': instance.clinicId,
      'name': instance.name,
      'on': instance.onValue,
    };
