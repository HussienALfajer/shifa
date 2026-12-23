// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'open_visit_request.g.dart';

@JsonSerializable()
class OpenVisitRequest {
  const OpenVisitRequest({
    required this.branchId,
    required this.commandId,
    required this.patientId,
    this.appointmentId,
    this.visitTypeId,
  });

  factory OpenVisitRequest.fromJson(Map<String, Object?> json) =>
      _$OpenVisitRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  final String branchId;
  final String commandId;
  final String patientId;
  @JsonKey(includeIfNull: false)
  final String? visitTypeId;

  Map<String, Object?> toJson() => _$OpenVisitRequestToJson(this);
}
