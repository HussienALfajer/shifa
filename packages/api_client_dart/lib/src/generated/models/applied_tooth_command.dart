// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'applied_tooth_charge.dart';
import 'consent_standing.dart';

part 'applied_tooth_command.g.dart';

@JsonSerializable()
class AppliedToothCommand {
  const AppliedToothCommand({
    required this.charges,
    required this.commandId,
    required this.consent,
    required this.teeth,
  });

  factory AppliedToothCommand.fromJson(Map<String, Object?> json) =>
      _$AppliedToothCommandFromJson(json);

  final List<AppliedToothCharge> charges;
  final String commandId;
  @JsonKey(includeIfNull: true)
  final ConsentStanding? consent;
  final List<dynamic> teeth;

  Map<String, Object?> toJson() => _$AppliedToothCommandToJson(this);
}
