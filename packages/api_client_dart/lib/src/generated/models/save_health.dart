// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'blood_group.dart';
import 'health_answer_input.dart';

part 'save_health.g.dart';

@JsonSerializable()
class SaveHealth {
  const SaveHealth({
    required this.allergies,
    required this.blood,
    required this.chronic,
    required this.commandId,
    required this.expectVersion,
    required this.medicines,
  });

  factory SaveHealth.fromJson(Map<String, Object?> json) =>
      _$SaveHealthFromJson(json);

  @JsonKey(includeIfNull: true)
  final HealthAnswerInput? allergies;
  @JsonKey(includeIfNull: true)
  final BloodGroup? blood;
  @JsonKey(includeIfNull: true)
  final HealthAnswerInput? chronic;
  final String commandId;
  final int expectVersion;
  @JsonKey(includeIfNull: true)
  final HealthAnswerInput? medicines;

  Map<String, Object?> toJson() => _$SaveHealthToJson(this);
}
