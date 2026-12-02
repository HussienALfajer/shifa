// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';
import 'queue_entry.dart';
import 'ticket.dart';

part 'queue_arrive_result.g.dart';

@JsonSerializable()
class QueueArriveResult {
  const QueueArriveResult({
    required this.card,
    required this.entry,
    required this.ticket,
  });

  factory QueueArriveResult.fromJson(Map<String, Object?> json) =>
      _$QueueArriveResultFromJson(json);

  final QueueCard card;
  final QueueEntry entry;
  final Ticket ticket;

  Map<String, Object?> toJson() => _$QueueArriveResultToJson(this);
}
