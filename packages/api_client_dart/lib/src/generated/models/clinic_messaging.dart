// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'messaging_day.dart';
import 'whats_app_state_name.dart';

part 'clinic_messaging.g.dart';

@JsonSerializable()
class ClinicMessaging {
  const ClinicMessaging({
    required this.days,
    required this.hiddenNumbers,
    required this.lastSeenAt,
    required this.optIns,
    required this.pausedUntil,
    required this.since,
    required this.state,
    required this.stopReason,
    required this.stopped,
    required this.stoppedAt,
    required this.version,
    required this.warnings30d,
  });

  factory ClinicMessaging.fromJson(Map<String, Object?> json) =>
      _$ClinicMessagingFromJson(json);

  final List<MessagingDay> days;
  final int hiddenNumbers;
  @JsonKey(includeIfNull: true)
  final DateTime? lastSeenAt;
  final int optIns;
  @JsonKey(includeIfNull: true)
  final DateTime? pausedUntil;
  @JsonKey(includeIfNull: true)
  final DateTime? since;
  final WhatsAppStateName state;
  @JsonKey(includeIfNull: true)
  final String? stopReason;
  final bool stopped;
  @JsonKey(includeIfNull: true)
  final DateTime? stoppedAt;
  final int version;
  final int warnings30d;

  Map<String, Object?> toJson() => _$ClinicMessagingToJson(this);
}
