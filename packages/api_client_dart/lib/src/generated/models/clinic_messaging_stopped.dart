// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinic_messaging.dart';

part 'clinic_messaging_stopped.g.dart';

@JsonSerializable()
class ClinicMessagingStopped {
  const ClinicMessagingStopped({
    required this.messaging,
    required this.movedToTasks,
  });

  factory ClinicMessagingStopped.fromJson(Map<String, Object?> json) =>
      _$ClinicMessagingStoppedFromJson(json);

  final ClinicMessaging messaging;
  final int movedToTasks;

  Map<String, Object?> toJson() => _$ClinicMessagingStoppedToJson(this);
}
