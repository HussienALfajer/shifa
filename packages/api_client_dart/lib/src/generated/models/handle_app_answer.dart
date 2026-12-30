// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'handle_app_answer.g.dart';

@JsonSerializable()
class HandleAppAnswer {
  const HandleAppAnswer({required this.commandId});

  factory HandleAppAnswer.fromJson(Map<String, Object?> json) =>
      _$HandleAppAnswerFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$HandleAppAnswerToJson(this);
}
