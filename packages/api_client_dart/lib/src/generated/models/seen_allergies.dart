// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allergy_record_state.dart';
import 'seen_allergy.dart';

part 'seen_allergies.g.dart';

@JsonSerializable()
class SeenAllergies {
  const SeenAllergies({required this.allergies, required this.state});

  factory SeenAllergies.fromJson(Map<String, Object?> json) =>
      _$SeenAllergiesFromJson(json);

  final List<SeenAllergy> allergies;
  final AllergyRecordState state;

  Map<String, Object?> toJson() => _$SeenAllergiesToJson(this);
}
