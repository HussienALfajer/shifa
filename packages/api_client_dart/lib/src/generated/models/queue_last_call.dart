// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_last_call.g.dart';

@JsonSerializable()
class QueueLastCall {
  const QueueLastCall({
    required this.at,
    required this.deviceLabel,
    required this.number,
  });

  factory QueueLastCall.fromJson(Map<String, Object?> json) =>
      _$QueueLastCallFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? deviceLabel;
  final int number;

  Map<String, Object?> toJson() => _$QueueLastCallToJson(this);
}
