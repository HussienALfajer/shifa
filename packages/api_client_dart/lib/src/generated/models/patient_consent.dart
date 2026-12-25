// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_consent.g.dart';

@JsonSerializable()
class PatientConsent {
  const PatientConsent({required this.privacyVersion});

  factory PatientConsent.fromJson(Map<String, Object?> json) =>
      _$PatientConsentFromJson(json);

  final int privacyVersion;

  Map<String, Object?> toJson() => _$PatientConsentToJson(this);
}
