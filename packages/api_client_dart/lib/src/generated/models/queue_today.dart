// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';
import 'queue_screen_status.dart';
import 'queue_summary.dart';
import 'queue_ticket_label.dart';
import 'queue_today_voice.dart';

part 'queue_today.g.dart';

@JsonSerializable()
class QueueToday {
  const QueueToday({
    required this.cards,
    required this.date,
    required this.hasShiftsToday,
    required this.now,
    required this.screens,
    required this.summary,
    required this.ticketLabel,
    required this.timeZone,
    required this.voice,
  });

  factory QueueToday.fromJson(Map<String, Object?> json) =>
      _$QueueTodayFromJson(json);

  final List<QueueCard> cards;
  final String date;
  final bool hasShiftsToday;
  final DateTime now;
  final List<QueueScreenStatus> screens;
  final QueueSummary summary;
  final QueueTicketLabel ticketLabel;
  final String timeZone;
  final QueueTodayVoice voice;

  Map<String, Object?> toJson() => _$QueueTodayToJson(this);
}
