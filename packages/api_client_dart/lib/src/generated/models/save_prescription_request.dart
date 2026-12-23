// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'rx_line_input.dart';

part 'save_prescription_request.g.dart';

@JsonSerializable()
class SavePrescriptionRequest {
  const SavePrescriptionRequest({
    required this.advice,
    required this.commandId,
    required this.deviceTime,
    required this.expectVersion,
    required this.lines,
    this.usedTemplateId,
  });

  factory SavePrescriptionRequest.fromJson(Map<String, Object?> json) =>
      _$SavePrescriptionRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? advice;
  final String commandId;
  final DateTime deviceTime;
  final int expectVersion;
  final List<RxLineInput> lines;
  @JsonKey(includeIfNull: false)
  final String? usedTemplateId;

  Map<String, Object?> toJson() => _$SavePrescriptionRequestToJson(this);
}
