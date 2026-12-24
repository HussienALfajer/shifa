// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'task_counts.g.dart';

@JsonSerializable()
class TaskCounts {
  const TaskCounts({
    required this.all,
    required this.call,
    required this.noReply,
    required this.whatsapp,
  });

  factory TaskCounts.fromJson(Map<String, Object?> json) =>
      _$TaskCountsFromJson(json);

  final int all;
  final int call;
  @JsonKey(name: 'no_reply')
  final int noReply;
  final int whatsapp;

  Map<String, Object?> toJson() => _$TaskCountsToJson(this);
}
