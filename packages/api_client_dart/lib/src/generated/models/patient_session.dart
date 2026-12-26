// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'person.dart';

part 'patient_session.g.dart';

@JsonSerializable()
class PatientSession {
  const PatientSession({
    required this.consentVersion,
    required this.currentVersion,
    required this.deletesOn,
    required this.devices,
    required this.expiresAt,
    required this.family,
    required this.fileViewers,
    required this.inOneClinic,
    required this.persons,
    required this.phoneMasked,
    required this.sharedClinics,
  });

  factory PatientSession.fromJson(Map<String, Object?> json) =>
      _$PatientSessionFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? consentVersion;
  final int currentVersion;
  @JsonKey(includeIfNull: true)
  final DateTime? deletesOn;
  final int devices;
  final DateTime expiresAt;
  final int family;
  final int fileViewers;
  final bool inOneClinic;
  final List<Person> persons;
  final String phoneMasked;
  final int sharedClinics;

  Map<String, Object?> toJson() => _$PatientSessionToJson(this);
}
