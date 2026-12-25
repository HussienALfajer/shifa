// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'join_online_patient.g.dart';

@JsonSerializable()
class JoinOnlinePatient {
  const JoinOnlinePatient({
    required this.commandId,
    required this.expectVersion,
    required this.intoPatientId,
  });

  factory JoinOnlinePatient.fromJson(Map<String, Object?> json) =>
      _$JoinOnlinePatientFromJson(json);

  final String commandId;
  final int expectVersion;
  final String intoPatientId;

  Map<String, Object?> toJson() => _$JoinOnlinePatientToJson(this);
}
