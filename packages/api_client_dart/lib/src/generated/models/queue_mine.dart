// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';
import 'queue_next_occurrence.dart';

part 'queue_mine.g.dart';

@JsonSerializable()
class QueueMine {
  const QueueMine({
    required this.card,
    required this.newAddendaCount,
    required this.nextOccurrence,
    required this.now,
    required this.timeZone,
    required this.unsignedCount,
  });

  factory QueueMine.fromJson(Map<String, Object?> json) =>
      _$QueueMineFromJson(json);

  @JsonKey(includeIfNull: true)
  final QueueCard? card;
  @JsonKey(includeIfNull: true)
  final int? newAddendaCount;
  @JsonKey(includeIfNull: true)
  final QueueNextOccurrence? nextOccurrence;
  final DateTime now;
  final String timeZone;
  @JsonKey(includeIfNull: true)
  final int? unsignedCount;

  Map<String, Object?> toJson() => _$QueueMineToJson(this);
}
