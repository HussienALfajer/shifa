// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'seen_allergy.g.dart';

@JsonSerializable()
class SeenAllergy {
  const SeenAllergy({required this.historyItemId, required this.revision});

  factory SeenAllergy.fromJson(Map<String, Object?> json) =>
      _$SeenAllergyFromJson(json);

  final String historyItemId;
  final int revision;

  Map<String, Object?> toJson() => _$SeenAllergyToJson(this);
}
