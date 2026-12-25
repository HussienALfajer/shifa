// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'patient_command.g.dart';

@JsonSerializable()
class PatientCommand {
  const PatientCommand({required this.commandId});

  factory PatientCommand.fromJson(Map<String, Object?> json) =>
      _$PatientCommandFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$PatientCommandToJson(this);
}
