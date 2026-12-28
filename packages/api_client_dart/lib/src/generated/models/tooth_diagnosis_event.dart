// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'tooth_command_kind.dart';
import 'tooth_diagnosis_values.dart';
import 'tooth_event_end.dart';
import 'tooth_event_kind.dart';

part 'tooth_diagnosis_event.g.dart';

@JsonSerializable()
class ToothDiagnosisEvent {
  const ToothDiagnosisEvent({
    required this.at,
    required this.byName,
    required this.command,
    required this.commandId,
    required this.day,
    required this.end,
    required this.id,
    required this.kind,
    required this.order,
    required this.undoes,
    required this.values,
    required this.version,
    required this.visitId,
  });

  factory ToothDiagnosisEvent.fromJson(Map<String, Object?> json) =>
      _$ToothDiagnosisEventFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final ToothCommandKind command;
  final String commandId;
  final String day;
  @JsonKey(includeIfNull: true)
  final ToothEventEnd? end;
  final String id;
  final ToothEventKind kind;
  final int order;
  @JsonKey(includeIfNull: true)
  final String? undoes;
  @JsonKey(includeIfNull: true)
  final ToothDiagnosisValues? values;
  final int version;
  final String visitId;

  Map<String, Object?> toJson() => _$ToothDiagnosisEventToJson(this);
}
