// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'deletion_appointments.dart';

part 'delete_account_request.g.dart';

@JsonSerializable()
class DeleteAccountRequest {
  const DeleteAccountRequest({
    required this.appointments,
    required this.commandId,
    required this.proofId,
  });

  factory DeleteAccountRequest.fromJson(Map<String, Object?> json) =>
      _$DeleteAccountRequestFromJson(json);

  final DeletionAppointments appointments;
  final String commandId;
  final String proofId;

  Map<String, Object?> toJson() => _$DeleteAccountRequestToJson(this);
}
