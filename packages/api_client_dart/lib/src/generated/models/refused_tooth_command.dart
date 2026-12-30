// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'consent_standing.dart';
import 'tooth_charge_option.dart';
import 'tooth_impossible.dart';
import 'tooth_number.dart';
import 'tooth_refusal_code.dart';

part 'refused_tooth_command.g.dart';

@JsonSerializable()
class RefusedToothCommand {
  const RefusedToothCommand({
    required this.code,
    required this.commandId,
    required this.reason,
    required this.recordIds,
    required this.teeth,
    required this.tooth,
    this.consent,
    this.consentKind,
    this.consentOn,
    this.treatments,
  });

  factory RefusedToothCommand.fromJson(Map<String, Object?> json) =>
      _$RefusedToothCommandFromJson(json);

  final ToothRefusalCode code;
  final String commandId;
  @JsonKey(includeIfNull: false)
  final ConsentStanding? consent;
  @JsonKey(includeIfNull: false)
  final ConsentKind? consentKind;
  @JsonKey(includeIfNull: false)
  final String? consentOn;
  @JsonKey(includeIfNull: true)
  final ToothImpossible? reason;
  final List<String> recordIds;
  final List<dynamic> teeth;
  @JsonKey(includeIfNull: true)
  final ToothNumber? tooth;
  @JsonKey(includeIfNull: false)
  final List<ToothChargeOption>? treatments;

  Map<String, Object?> toJson() => _$RefusedToothCommandToJson(this);
}
