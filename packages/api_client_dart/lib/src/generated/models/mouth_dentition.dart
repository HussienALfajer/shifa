// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'dentition.dart';
import 'dentition_event.dart';
import 'tooth_number.dart';
import 'tooth_record_action.dart';
import 'tooth_record_ended.dart';
import 'visit_state.dart';

part 'mouth_dentition.g.dart';

@JsonSerializable()
class MouthDentition {
  const MouthDentition({
    required this.allowed,
    required this.dentition,
    required this.ended,
    required this.events,
    required this.id,
    required this.milkTeeth,
    required this.recordedAt,
    required this.recordedByName,
    required this.since,
    required this.version,
    required this.visitCancelled,
    required this.visitId,
    required this.visitState,
  });

  factory MouthDentition.fromJson(Map<String, Object?> json) =>
      _$MouthDentitionFromJson(json);

  final List<ToothRecordAction> allowed;
  final Dentition dentition;
  @JsonKey(includeIfNull: true)
  final ToothRecordEnded? ended;
  final List<DentitionEvent> events;
  final String id;
  final List<ToothNumber> milkTeeth;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final String since;
  final int version;
  final bool visitCancelled;
  final String visitId;
  final VisitState visitState;

  Map<String, Object?> toJson() => _$MouthDentitionToJson(this);
}
