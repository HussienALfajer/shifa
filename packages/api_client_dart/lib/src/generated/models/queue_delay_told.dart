// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_delay_told.g.dart';

@JsonSerializable()
class QueueDelayTold {
  const QueueDelayTold({
    required this.call,
    required this.manual,
    required this.sent,
    required this.total,
  });

  factory QueueDelayTold.fromJson(Map<String, Object?> json) =>
      _$QueueDelayToldFromJson(json);

  final int call;
  final int manual;
  final int sent;
  final int total;

  Map<String, Object?> toJson() => _$QueueDelayToldToJson(this);
}
