// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'tooth_question.g.dart';

@JsonSerializable()
class ToothQuestion {
  const ToothQuestion({required this.charts, required this.tooth});

  factory ToothQuestion.fromJson(Map<String, Object?> json) =>
      _$ToothQuestionFromJson(json);

  final List<List<String>> charts;
  final dynamic tooth;

  Map<String, Object?> toJson() => _$ToothQuestionToJson(this);
}
