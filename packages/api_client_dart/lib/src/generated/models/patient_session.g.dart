// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSession _$PatientSessionFromJson(Map<String, dynamic> json) =>
    PatientSession(
      consentVersion: (json['consentVersion'] as num?)?.toInt(),
      currentVersion: (json['currentVersion'] as num).toInt(),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      persons: (json['persons'] as List<dynamic>)
          .map((e) => Person.fromJson(e as Map<String, dynamic>))
          .toList(),
      phoneMasked: json['phoneMasked'] as String,
    );

Map<String, dynamic> _$PatientSessionToJson(PatientSession instance) =>
    <String, dynamic>{
      'consentVersion': instance.consentVersion,
      'currentVersion': instance.currentVersion,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'persons': instance.persons,
      'phoneMasked': instance.phoneMasked,
    };
