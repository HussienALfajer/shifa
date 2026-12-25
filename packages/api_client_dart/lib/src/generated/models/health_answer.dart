// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'health_says.dart';

part 'health_answer.g.dart';

@JsonSerializable()
class HealthAnswer {
  const HealthAnswer({required this.items, required this.says});

  factory HealthAnswer.fromJson(Map<String, Object?> json) =>
      _$HealthAnswerFromJson(json);

  final List<String> items;
  final HealthSays says;

  Map<String, Object?> toJson() => _$HealthAnswerToJson(this);
}
