// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_parts.dart';

part 'clinic_consent_text.g.dart';

@JsonSerializable()
class ClinicConsentText {
  const ClinicConsentText({
    required this.at,
    required this.byName,
    required this.current,
    required this.parts,
    required this.signedCount,
    required this.statement,
    required this.title,
    required this.version,
  });

  factory ClinicConsentText.fromJson(Map<String, Object?> json) =>
      _$ClinicConsentTextFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final bool current;
  final ConsentParts parts;
  final int signedCount;
  final String statement;
  final String title;
  final int version;

  Map<String, Object?> toJson() => _$ClinicConsentTextToJson(this);
}
