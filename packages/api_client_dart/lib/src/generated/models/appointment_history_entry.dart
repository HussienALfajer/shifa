// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_action.dart';
import 'appointment_end_reason.dart';
import 'confirm_channel.dart';
import 'history_actor_kind.dart';
import 'online_source.dart';

part 'appointment_history_entry.g.dart';

@JsonSerializable()
class AppointmentHistoryEntry {
  const AppointmentHistoryEntry({
    required this.action,
    required this.actorKind,
    required this.actorName,
    required this.at,
    required this.channel,
    required this.deviceLabel,
    required this.deviceTime,
    required this.from,
    required this.fromQueueNumber,
    required this.queueNumber,
    required this.reason,
    required this.source,
    required this.ticketNumber,
  });

  factory AppointmentHistoryEntry.fromJson(Map<String, Object?> json) =>
      _$AppointmentHistoryEntryFromJson(json);

  final AppointmentAction action;
  final HistoryActorKind actorKind;
  @JsonKey(includeIfNull: true)
  final String? actorName;
  final DateTime at;
  @JsonKey(includeIfNull: true)
  final ConfirmChannel? channel;
  @JsonKey(includeIfNull: true)
  final String? deviceLabel;
  @JsonKey(includeIfNull: true)
  final DateTime? deviceTime;
  @JsonKey(includeIfNull: true)
  final DateTime? from;
  @JsonKey(includeIfNull: true)
  final int? fromQueueNumber;
  @JsonKey(includeIfNull: true)
  final int? queueNumber;
  @JsonKey(includeIfNull: true)
  final AppointmentEndReason? reason;
  @JsonKey(includeIfNull: true)
  final OnlineSource? source;
  @JsonKey(includeIfNull: true)
  final int? ticketNumber;

  Map<String, Object?> toJson() => _$AppointmentHistoryEntryToJson(this);
}
