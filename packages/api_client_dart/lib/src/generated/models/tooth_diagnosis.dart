// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_diagnosis_event.dart';
import 'tooth_diagnosis_kind.dart';
import 'tooth_number.dart';
import 'tooth_record_action.dart';
import 'tooth_record_ended.dart';
import 'visit_state.dart';

part 'tooth_diagnosis.g.dart';

@JsonSerializable()
class ToothDiagnosis {
  const ToothDiagnosis({
    required this.allowed,
    required this.code,
    required this.ended,
    required this.events,
    required this.id,
    required this.kind,
    required this.listVersion,
    required this.recordedAt,
    required this.recordedByName,
    required this.since,
    required this.text,
    required this.tooth,
    required this.version,
    required this.visitCancelled,
    required this.visitId,
    required this.visitState,
  });

  factory ToothDiagnosis.fromJson(Map<String, Object?> json) =>
      _$ToothDiagnosisFromJson(json);

  final List<ToothRecordAction> allowed;
  @JsonKey(includeIfNull: true)
  final String? code;
  @JsonKey(includeIfNull: true)
  final ToothRecordEnded? ended;
  final List<ToothDiagnosisEvent> events;
  final String id;
  final ToothDiagnosisKind kind;
  @JsonKey(includeIfNull: true)
  final String? listVersion;
  final DateTime recordedAt;
  @JsonKey(includeIfNull: true)
  final String? recordedByName;
  final String since;
  final String text;
  final ToothNumber tooth;
  final int version;
  final bool visitCancelled;
  final String visitId;
  final VisitState visitState;

  Map<String, Object?> toJson() => _$ToothDiagnosisToJson(this);
}
