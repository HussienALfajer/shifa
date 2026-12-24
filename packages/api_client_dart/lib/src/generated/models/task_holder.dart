// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'task_holder.g.dart';

@JsonSerializable()
class TaskHolder {
  const TaskHolder({
    required this.at,
    required this.memberId,
    required this.name,
  });

  factory TaskHolder.fromJson(Map<String, Object?> json) =>
      _$TaskHolderFromJson(json);

  final DateTime at;
  final String memberId;
  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$TaskHolderToJson(this);
}
