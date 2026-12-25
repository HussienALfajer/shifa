// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'deletion_appointments.dart';

part 'web_deletion_confirm.g.dart';

@JsonSerializable()
class WebDeletionConfirm {
  const WebDeletionConfirm({
    required this.appointments,
    required this.commandId,
  });

  factory WebDeletionConfirm.fromJson(Map<String, Object?> json) =>
      _$WebDeletionConfirmFromJson(json);

  final DeletionAppointments appointments;
  final String commandId;

  Map<String, Object?> toJson() => _$WebDeletionConfirmToJson(this);
}
