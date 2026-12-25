// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'keep_online_patient.g.dart';

@JsonSerializable()
class KeepOnlinePatient {
  const KeepOnlinePatient({
    required this.commandId,
    required this.expectVersion,
  });

  factory KeepOnlinePatient.fromJson(Map<String, Object?> json) =>
      _$KeepOnlinePatientFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$KeepOnlinePatientToJson(this);
}
