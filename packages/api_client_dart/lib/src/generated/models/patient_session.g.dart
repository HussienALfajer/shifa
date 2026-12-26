// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSession _$PatientSessionFromJson(Map<String, dynamic> json) =>
    PatientSession(
      consentVersion: (json['consentVersion'] as num?)?.toInt(),
      currentVersion: (json['currentVersion'] as num).toInt(),
      deletesOn: json['deletesOn'] == null
          ? null
          : DateTime.parse(json['deletesOn'] as String),
      devices: (json['devices'] as num).toInt(),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      family: (json['family'] as num).toInt(),
      fileViewers: (json['fileViewers'] as num).toInt(),
      inOneClinic: json['inOneClinic'] as bool,
      persons: (json['persons'] as List<dynamic>)
          .map((e) => Person.fromJson(e as Map<String, dynamic>))
          .toList(),
      phoneMasked: json['phoneMasked'] as String,
      sharedClinics: (json['sharedClinics'] as num).toInt(),
    );

Map<String, dynamic> _$PatientSessionToJson(PatientSession instance) =>
    <String, dynamic>{
      'consentVersion': instance.consentVersion,
      'currentVersion': instance.currentVersion,
      'deletesOn': instance.deletesOn?.toIso8601String(),
      'devices': instance.devices,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'family': instance.family,
      'fileViewers': instance.fileViewers,
      'inOneClinic': instance.inOneClinic,
      'persons': instance.persons,
      'phoneMasked': instance.phoneMasked,
      'sharedClinics': instance.sharedClinics,
    };
