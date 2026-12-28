// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bridge_role.dart';
import 'extraction_reason.dart';
import 'mouth_area.dart';
import 'tooth_detail.dart';
import 'tooth_item.dart';
import 'tooth_number.dart';
import 'tooth_record_action.dart';
import 'tooth_record_ended.dart';
import 'tooth_record_event.dart';
import 'tooth_status.dart';
import 'tooth_surface.dart';
import 'visit_state.dart';

part 'tooth_record.g.dart';

@JsonSerializable()
class ToothRecord {
  const ToothRecord({
    required this.allowed,
    required this.area,
    required this.beside,
    required this.detail,
    required this.detailText,
    required this.doneOn,
    required this.ended,
    required this.events,
    required this.groupId,
    required this.id,
    required this.item,
    required this.reason,
    required this.reasonText,
    required this.recordedAt,
    required this.recordedByName,
    required this.referred,
    required this.role,
    required this.since,
    required this.status,
    required this.surfaces,
    required this.tooth,
    required this.version,
    required this.visitCancelled,
    required this.visitId,
    required this.visitState,
  });

  factory ToothRecord.fromJson(Map<String, Object?> json) =>
      _$ToothRecordFromJson(json);

  final List<ToothRecordAction> allowed;
  @JsonKey(includeIfNull: true)
  final MouthArea? area;
  final bool beside;
  @JsonKey(includeIfNull: true)
  final ToothDetail? detail;
  @JsonKey(includeIfNull: true)
  final String? detailText;
  @JsonKey(includeIfNull: true)
  final String? doneOn;
  @JsonKey(includeIfNull: true)
  final ToothRecordEnded? ended;
  final List<ToothRecordEvent> events;
  @JsonKey(includeIfNull: true)
  final String? groupId;
  final String id;
  final ToothItem item;
  @JsonKey(includeIfNull: true)
  final ExtractionReason? reason;
  @JsonKey(includeIfNull: true)
  final String? reasonText;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final bool referred;
  @JsonKey(includeIfNull: true)
  final BridgeRole? role;
  final String since;
  final ToothStatus status;
  final List<ToothSurface> surfaces;
  @JsonKey(includeIfNull: true)
  final ToothNumber? tooth;
  final int version;
  final bool visitCancelled;
  final String visitId;
  final VisitState visitState;

  Map<String, Object?> toJson() => _$ToothRecordToJson(this);
}
