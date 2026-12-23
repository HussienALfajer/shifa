// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'no_known_allergy.dart';

part 'no_known_allergy_result.g.dart';

@JsonSerializable()
class NoKnownAllergyResult {
  const NoKnownAllergyResult({required this.noKnownAllergy});

  factory NoKnownAllergyResult.fromJson(Map<String, Object?> json) =>
      _$NoKnownAllergyResultFromJson(json);

  final NoKnownAllergy noKnownAllergy;

  Map<String, Object?> toJson() => _$NoKnownAllergyResultToJson(this);
}
