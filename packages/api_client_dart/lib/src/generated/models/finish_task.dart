// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'task_way.dart';

part 'finish_task.g.dart';

@JsonSerializable()
class FinishTask {
  const FinishTask({required this.commandId, required this.way});

  factory FinishTask.fromJson(Map<String, Object?> json) =>
      _$FinishTaskFromJson(json);

  final String commandId;
  final TaskWay way;

  Map<String, Object?> toJson() => _$FinishTaskToJson(this);
}
