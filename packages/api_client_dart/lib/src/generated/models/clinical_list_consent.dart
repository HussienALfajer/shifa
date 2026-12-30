// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_parts.dart';

part 'clinical_list_consent.g.dart';

@JsonSerializable()
class ClinicalListConsent {
  const ClinicalListConsent({required this.parts, required this.statement});

  factory ClinicalListConsent.fromJson(Map<String, Object?> json) =>
      _$ClinicalListConsentFromJson(json);

  final ConsentParts parts;
  final String statement;

  Map<String, Object?> toJson() => _$ClinicalListConsentToJson(this);
}
