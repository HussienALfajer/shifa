// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_all_messaging.g.dart';

@JsonSerializable()
class StopAllMessaging {
  const StopAllMessaging({
    required this.commandId,
    required this.reason,
    required this.stopped,
  });

  factory StopAllMessaging.fromJson(Map<String, Object?> json) =>
      _$StopAllMessagingFromJson(json);

  final String commandId;
  final String reason;
  final bool stopped;

  Map<String, Object?> toJson() => _$StopAllMessagingToJson(this);
}
