// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'wall_time.dart';

part 'queue_choice.g.dart';

@JsonSerializable()
class QueueChoice {
  const QueueChoice({required this.date, required this.shiftId});

  factory QueueChoice.fromJson(Map<String, Object?> json) =>
      _$QueueChoiceFromJson(json);

  final String date;
  final WallTime shiftId;

  Map<String, Object?> toJson() => _$QueueChoiceToJson(this);
}
