// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'task.dart';
import 'task_counts.dart';
import 'whats_app_state_name.dart';

part 'task_list.g.dart';

@JsonSerializable()
class TaskList {
  const TaskList({
    required this.counts,
    required this.items,
    required this.nextCursor,
    required this.whatsapp,
  });

  factory TaskList.fromJson(Map<String, Object?> json) =>
      _$TaskListFromJson(json);

  final TaskCounts counts;
  final List<Task> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final WhatsAppStateName whatsapp;

  Map<String, Object?> toJson() => _$TaskListToJson(this);
}
