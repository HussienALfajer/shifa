// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'task_command.g.dart';

@JsonSerializable()
class TaskCommand {
  const TaskCommand({required this.commandId});

  factory TaskCommand.fromJson(Map<String, Object?> json) =>
      _$TaskCommandFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$TaskCommandToJson(this);
}
