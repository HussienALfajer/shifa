// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'take_task.g.dart';

@JsonSerializable()
class TakeTask {
  const TakeTask({required this.expectVersion, this.takeOver});

  factory TakeTask.fromJson(Map<String, Object?> json) =>
      _$TakeTaskFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final bool? takeOver;

  Map<String, Object?> toJson() => _$TakeTaskToJson(this);
}
