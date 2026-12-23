// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'acknowledgement.dart';
import 'safety_allergy.dart';
import 'safety_state.dart';
import 'unchecked_cause.dart';

part 'line_safety.g.dart';

@JsonSerializable()
class LineSafety {
  const LineSafety({
    required this.acknowledgement,
    required this.allergies,
    required this.cause,
    required this.state,
  });

  factory LineSafety.fromJson(Map<String, Object?> json) =>
      _$LineSafetyFromJson(json);

  @JsonKey(includeIfNull: true)
  final Acknowledgement? acknowledgement;
  final List<SafetyAllergy> allergies;
  @JsonKey(includeIfNull: true)
  final UncheckedCause? cause;
  final SafetyState state;

  Map<String, Object?> toJson() => _$LineSafetyToJson(this);
}
