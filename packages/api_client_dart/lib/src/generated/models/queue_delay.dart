// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_delay_reason.dart';
import 'queue_delay_told.dart';

part 'queue_delay.g.dart';

@JsonSerializable()
class QueueDelay {
  const QueueDelay({
    required this.minutes,
    required this.reason,
    required this.recordedAt,
    required this.recordedByName,
    required this.started,
    required this.told,
  });

  factory QueueDelay.fromJson(Map<String, Object?> json) =>
      _$QueueDelayFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? minutes;
  @JsonKey(includeIfNull: true)
  final QueueDelayReason? reason;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final bool started;
  @JsonKey(includeIfNull: true)
  final QueueDelayTold? told;

  Map<String, Object?> toJson() => _$QueueDelayToJson(this);
}
