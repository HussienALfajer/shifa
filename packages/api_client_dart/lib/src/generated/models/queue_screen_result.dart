// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_screen.dart';

part 'queue_screen_result.g.dart';

@JsonSerializable()
class QueueScreenResult {
  const QueueScreenResult({required this.screen});

  factory QueueScreenResult.fromJson(Map<String, Object?> json) =>
      _$QueueScreenResultFromJson(json);

  final QueueScreen screen;

  Map<String, Object?> toJson() => _$QueueScreenResultToJson(this);
}
