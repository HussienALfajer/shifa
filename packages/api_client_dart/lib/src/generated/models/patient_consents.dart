// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent.dart';
import 'consent_kind.dart';
import 'consent_need.dart';

part 'patient_consents.g.dart';

@JsonSerializable()
class PatientConsents {
  const PatientConsents({
    required this.consents,
    required this.kinds,
    required this.mayStart,
    required this.mayWriteTexts,
    required this.needs,
  });

  factory PatientConsents.fromJson(Map<String, Object?> json) =>
      _$PatientConsentsFromJson(json);

  final List<Consent> consents;
  final List<ConsentKind> kinds;
  final bool mayStart;
  final bool mayWriteTexts;
  final List<ConsentNeed> needs;

  Map<String, Object?> toJson() => _$PatientConsentsToJson(this);
}
