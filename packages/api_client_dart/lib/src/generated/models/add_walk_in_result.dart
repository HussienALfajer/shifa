// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_card.dart';
import 'queue_entry.dart';
import 'ticket.dart';
import 'walk_in_patient_ref.dart';

part 'add_walk_in_result.g.dart';

@JsonSerializable()
class AddWalkInResult {
  const AddWalkInResult({
    required this.card,
    required this.entry,
    required this.patient,
    required this.ticket,
  });

  factory AddWalkInResult.fromJson(Map<String, Object?> json) =>
      _$AddWalkInResultFromJson(json);

  final QueueCard card;
  final QueueEntry entry;
  final WalkInPatientRef patient;
  final Ticket ticket;

  Map<String, Object?> toJson() => _$AddWalkInResultToJson(this);
}
