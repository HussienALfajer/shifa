// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'whats_app_action.dart';
import 'whats_app_opt_ins.dart';
import 'whats_app_state_cause.dart';
import 'whats_app_state_name.dart';

part 'whats_app_state.g.dart';

@JsonSerializable()
class WhatsAppState {
  const WhatsAppState({
    required this.allowed,
    required this.cause,
    required this.lastSeenAt,
    required this.linkedAt,
    required this.linkedBy,
    required this.optIns,
    required this.pausedUntil,
    required this.phoneMasked,
    required this.roomThisHour,
    required this.sentToday,
    required this.state,
    required this.unseenDays,
    required this.version,
    required this.waiting,
  });

  factory WhatsAppState.fromJson(Map<String, Object?> json) =>
      _$WhatsAppStateFromJson(json);

  final List<WhatsAppAction> allowed;
  @JsonKey(includeIfNull: true)
  final WhatsAppStateCause? cause;
  @JsonKey(includeIfNull: true)
  final DateTime? lastSeenAt;
  @JsonKey(includeIfNull: true)
  final DateTime? linkedAt;
  @JsonKey(includeIfNull: true)
  final String? linkedBy;
  final WhatsAppOptIns optIns;
  @JsonKey(includeIfNull: true)
  final DateTime? pausedUntil;
  @JsonKey(includeIfNull: true)
  final String? phoneMasked;
  final int roomThisHour;
  final int sentToday;
  final WhatsAppStateName state;
  @JsonKey(includeIfNull: true)
  final int? unseenDays;
  final int version;
  final int waiting;

  Map<String, Object?> toJson() => _$WhatsAppStateToJson(this);
}
