// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';
import 'queue_entry.dart';

part 'queue_move_result.g.dart';

@JsonSerializable()
class QueueMoveResult {
  const QueueMoveResult({required this.card, required this.entry});

  factory QueueMoveResult.fromJson(Map<String, Object?> json) =>
      _$QueueMoveResultFromJson(json);

  final QueueCard card;
  final QueueEntry entry;

  Map<String, Object?> toJson() => _$QueueMoveResultToJson(this);
}
