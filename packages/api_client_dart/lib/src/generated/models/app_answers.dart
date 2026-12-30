// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'app_answer_row.dart';

part 'app_answers.g.dart';

@JsonSerializable()
class AppAnswers {
  const AppAnswers({required this.count, required this.rows});

  factory AppAnswers.fromJson(Map<String, Object?> json) =>
      _$AppAnswersFromJson(json);

  final int count;
  final List<AppAnswerRow> rows;

  Map<String, Object?> toJson() => _$AppAnswersToJson(this);
}
