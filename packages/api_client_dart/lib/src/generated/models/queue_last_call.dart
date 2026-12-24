// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_confirm.dart';

part 'queue_last_call.g.dart';

@JsonSerializable()
class QueueLastCall {
  const QueueLastCall({
    required this.at,
    required this.callId,
    required this.confirm,
    required this.deviceLabel,
    required this.number,
    required this.phraseKey,
  });

  factory QueueLastCall.fromJson(Map<String, Object?> json) =>
      _$QueueLastCallFromJson(json);

  final DateTime at;
  final String callId;
  @JsonKey(includeIfNull: true)
  final CallConfirm? confirm;
  @JsonKey(includeIfNull: true)
  final String? deviceLabel;
  final int number;
  @JsonKey(includeIfNull: true)
  final String? phraseKey;

  Map<String, Object?> toJson() => _$QueueLastCallToJson(this);
}
