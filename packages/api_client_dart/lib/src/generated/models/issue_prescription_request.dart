// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signing_choice.dart';

part 'issue_prescription_request.g.dart';

@JsonSerializable()
class IssuePrescriptionRequest {
  const IssuePrescriptionRequest({
    required this.commandId,
    required this.diagnosis,
    required this.expectVersion,
    required this.medicationLineIds,
    required this.signing,
    this.showInApp,
  });

  factory IssuePrescriptionRequest.fromJson(Map<String, Object?> json) =>
      _$IssuePrescriptionRequestFromJson(json);

  final String commandId;
  final bool diagnosis;
  final int expectVersion;
  final List<String> medicationLineIds;
  @JsonKey(includeIfNull: false)
  final bool? showInApp;
  final SigningChoice signing;

  Map<String, Object?> toJson() => _$IssuePrescriptionRequestToJson(this);
}
