// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'safety_state.dart';
import 'seen_allergy.dart';

part 'seen_safety.g.dart';

@JsonSerializable()
class SeenSafety {
  const SeenSafety({required this.allergies, required this.state});

  factory SeenSafety.fromJson(Map<String, Object?> json) =>
      _$SeenSafetyFromJson(json);

  final List<SeenAllergy> allergies;
  final SafetyState state;

  Map<String, Object?> toJson() => _$SeenSafetyToJson(this);
}
