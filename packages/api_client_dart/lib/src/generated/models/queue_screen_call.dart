// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_result.dart';

part 'queue_screen_call.g.dart';

@JsonSerializable()
class QueueScreenCall {
  const QueueScreenCall({
    required this.at,
    required this.label,
    required this.number,
    required this.result,
  });

  factory QueueScreenCall.fromJson(Map<String, Object?> json) =>
      _$QueueScreenCallFromJson(json);

  final DateTime at;
  final String label;
  final int number;
  @JsonKey(includeIfNull: true)
  final CallResult? result;

  Map<String, Object?> toJson() => _$QueueScreenCallToJson(this);
}
