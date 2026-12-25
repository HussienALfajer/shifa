// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'health_says.dart';

part 'health_answer_input.g.dart';

@JsonSerializable()
class HealthAnswerInput {
  const HealthAnswerInput({required this.items, required this.says});

  factory HealthAnswerInput.fromJson(Map<String, Object?> json) =>
      _$HealthAnswerInputFromJson(json);

  final List<String> items;
  final HealthSays says;

  Map<String, Object?> toJson() => _$HealthAnswerInputToJson(this);
}
