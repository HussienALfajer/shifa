// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'answer_how.dart';

part 'desk_answer.g.dart';

@JsonSerializable()
class DeskAnswer {
  const DeskAnswer({required this.at, required this.byName, required this.how});

  factory DeskAnswer.fromJson(Map<String, Object?> json) =>
      _$DeskAnswerFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final AnswerHow how;

  Map<String, Object?> toJson() => _$DeskAnswerToJson(this);
}
