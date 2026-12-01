// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card_state.dart';
import 'queue_counts.dart';
import 'queue_delay.dart';
import 'queue_doctor.dart';
import 'queue_entry.dart';
import 'queue_last_call.dart';
import 'queue_next_occurrence.dart';
import 'queue_occurrence_info.dart';
import 'queue_room.dart';

part 'queue_card.g.dart';

@JsonSerializable()
class QueueCard {
  const QueueCard({
    required this.autoNoShowAt,
    required this.counts,
    required this.delay,
    required this.doctor,
    required this.exits,
    required this.inRoom,
    required this.lastCall,
    required this.nextOccurrence,
    required this.notArrived,
    required this.notArrivedCount,
    required this.occurrence,
    required this.queueId,
    required this.room,
    required this.state,
    required this.version,
    required this.waiting,
  });

  factory QueueCard.fromJson(Map<String, Object?> json) =>
      _$QueueCardFromJson(json);

  final DateTime autoNoShowAt;
  final QueueCounts counts;
  @JsonKey(includeIfNull: true)
  final QueueDelay? delay;
  final QueueDoctor doctor;
  final List<QueueEntry> exits;
  @JsonKey(includeIfNull: true)
  final QueueEntry? inRoom;
  @JsonKey(includeIfNull: true)
  final QueueLastCall? lastCall;
  @JsonKey(includeIfNull: true)
  final QueueNextOccurrence? nextOccurrence;
  final List<QueueEntry> notArrived;
  final int notArrivedCount;
  final QueueOccurrenceInfo occurrence;
  final String queueId;
  @JsonKey(includeIfNull: true)
  final QueueRoom? room;
  final QueueCardState state;
  final int version;
  final List<QueueEntry> waiting;

  Map<String, Object?> toJson() => _$QueueCardToJson(this);
}
