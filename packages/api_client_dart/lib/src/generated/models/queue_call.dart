// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_call.g.dart';

@JsonSerializable()
class QueueCall {
  const QueueCall({
    required this.at,
    required this.byDeviceLabel,
    required this.callId,
    required this.label,
    required this.queueId,
    required this.recall,
    required this.ticketNumber,
  });

  factory QueueCall.fromJson(Map<String, Object?> json) =>
      _$QueueCallFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byDeviceLabel;
  final String callId;
  final String label;
  final String queueId;
  final bool recall;
  final int ticketNumber;

  Map<String, Object?> toJson() => _$QueueCallToJson(this);
}
