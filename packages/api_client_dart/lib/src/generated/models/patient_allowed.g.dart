// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_allowed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAllowed _$PatientAllowedFromJson(Map<String, dynamic> json) =>
    PatientAllowed(
      archive: json['archive'] as bool,
      edit: json['edit'] as bool,
      merge: json['merge'] as bool,
      readLog: json['readLog'] as bool,
      restore: json['restore'] as bool,
    );

Map<String, dynamic> _$PatientAllowedToJson(PatientAllowed instance) =>
    <String, dynamic>{
      'archive': instance.archive,
      'edit': instance.edit,
      'merge': instance.merge,
      'readLog': instance.readLog,
      'restore': instance.restore,
    };
