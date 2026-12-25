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
    required this.expiresAt,
    required this.persons,
    required this.phoneMasked,
  });

  factory PatientSession.fromJson(Map<String, Object?> json) =>
      _$PatientSessionFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? consentVersion;
  final int currentVersion;
  final DateTime expiresAt;
  final List<Person> persons;
  final String phoneMasked;

  Map<String, Object?> toJson() => _$PatientSessionToJson(this);
}
