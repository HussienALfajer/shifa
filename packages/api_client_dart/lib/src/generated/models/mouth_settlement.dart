// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'mouth_settlement_event.dart';
import 'tooth_number.dart';
import 'tooth_record_action.dart';
import 'tooth_record_ended.dart';
import 'visit_state.dart';

part 'mouth_settlement.g.dart';

@JsonSerializable()
class MouthSettlement {
  const MouthSettlement({
    required this.allowed,
    required this.ended,
    required this.events,
    required this.id,
    required this.recordedAt,
    required this.recordedByName,
    required this.since,
    required this.tooth,
    required this.version,
    required this.visitCancelled,
    required this.visitId,
    required this.visitState,
  });

  factory MouthSettlement.fromJson(Map<String, Object?> json) =>
      _$MouthSettlementFromJson(json);

  final List<ToothRecordAction> allowed;
  @JsonKey(includeIfNull: true)
  final ToothRecordEnded? ended;
  final List<MouthSettlementEvent> events;
  final String id;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final String since;
  @JsonKey(includeIfNull: true)
  final ToothNumber? tooth;
  final int version;
  final bool visitCancelled;
  final String visitId;
  final VisitState visitState;

  Map<String, Object?> toJson() => _$MouthSettlementToJson(this);
}
