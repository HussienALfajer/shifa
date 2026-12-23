// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'safety_state.dart';
import 'unchecked_cause.dart';

part 'found_safety.g.dart';

@JsonSerializable()
class FoundSafety {
  const FoundSafety({required this.cause, required this.state});

  factory FoundSafety.fromJson(Map<String, Object?> json) =>
      _$FoundSafetyFromJson(json);

  @JsonKey(includeIfNull: true)
  final UncheckedCause? cause;
  final SafetyState state;

  Map<String, Object?> toJson() => _$FoundSafetyToJson(this);
}
