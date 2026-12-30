// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_answer.dart';
import 'dentition.dart';
import 'extraction_reason.dart';
import 'tooth_charge.dart';
import 'tooth_command_kind.dart';
import 'tooth_detail.dart';
import 'tooth_diagnosis_kind.dart';
import 'tooth_item.dart';
import 'tooth_number.dart';
import 'tooth_part.dart';
import 'tooth_status.dart';
import 'tooth_surface.dart';
import 'tooth_version.dart';

part 'tooth_command.g.dart';

@JsonSerializable()
class ToothCommand {
  const ToothCommand({
    required this.baseVersions,
    required this.commandId,
    required this.deviceTime,
    required this.kind,
    this.ask,
    this.charges,
    this.consentAnswer,
    this.dentition,
    this.detail,
    this.detailText,
    this.diagnosisCode,
    this.diagnosisKind,
    this.doneOn,
    this.groupId,
    this.item,
    this.keep,
    this.listVersion,
    this.milkTeeth,
    this.parts,
    this.reason,
    this.reasonText,
    this.recordId,
    this.referred,
    this.status,
    this.surfaces,
    this.text,
    this.tooth,
    this.wrongReason,
    this.after = const [],
    this.ends = const [],
  });

  factory ToothCommand.fromJson(Map<String, Object?> json) =>
      _$ToothCommandFromJson(json);

  final List<String> after;
  @JsonKey(includeIfNull: false)
  final bool? ask;
  final List<ToothVersion> baseVersions;
  @JsonKey(includeIfNull: false)
  final List<ToothCharge>? charges;
  final String commandId;
  @JsonKey(includeIfNull: false)
  final ConsentAnswer? consentAnswer;
  @JsonKey(includeIfNull: false)
  final Dentition? dentition;
  @JsonKey(includeIfNull: false)
  final ToothDetail? detail;
  @JsonKey(includeIfNull: false)
  final String? detailText;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final String? diagnosisCode;
  @JsonKey(includeIfNull: false)
  final ToothDiagnosisKind? diagnosisKind;
  @JsonKey(includeIfNull: false)
  final String? doneOn;
  final List<String> ends;
  @JsonKey(includeIfNull: false)
  final String? groupId;
  @JsonKey(includeIfNull: false)
  final ToothItem? item;
  @JsonKey(includeIfNull: false)
  final List<String>? keep;
  final ToothCommandKind kind;
  @JsonKey(includeIfNull: false)
  final String? listVersion;
  @JsonKey(includeIfNull: false)
  final List<ToothNumber>? milkTeeth;
  @JsonKey(includeIfNull: false)
  final List<ToothPart>? parts;
  @JsonKey(includeIfNull: false)
  final ExtractionReason? reason;
  @JsonKey(includeIfNull: false)
  final String? reasonText;
  @JsonKey(includeIfNull: false)
  final String? recordId;
  @JsonKey(includeIfNull: false)
  final bool? referred;
  @JsonKey(includeIfNull: false)
  final ToothStatus? status;
  @JsonKey(includeIfNull: false)
  final List<ToothSurface>? surfaces;
  @JsonKey(includeIfNull: false)
  final String? text;
  @JsonKey(includeIfNull: false)
  final ToothNumber? tooth;
  @JsonKey(includeIfNull: false)
  final String? wrongReason;

  Map<String, Object?> toJson() => _$ToothCommandToJson(this);
}
