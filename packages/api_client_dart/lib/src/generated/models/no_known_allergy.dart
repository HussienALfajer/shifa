// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'no_known_allergy.g.dart';

@JsonSerializable()
class NoKnownAllergy {
  const NoKnownAllergy({required this.byName, required this.since});

  factory NoKnownAllergy.fromJson(Map<String, Object?> json) =>
      _$NoKnownAllergyFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;
  final String since;

  Map<String, Object?> toJson() => _$NoKnownAllergyToJson(this);
}
