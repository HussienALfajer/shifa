// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'signing_choice.dart';

part 'preview_prescription_request.g.dart';

@JsonSerializable()
class PreviewPrescriptionRequest {
  const PreviewPrescriptionRequest({
    required this.diagnosis,
    required this.signing,
  });

  factory PreviewPrescriptionRequest.fromJson(Map<String, Object?> json) =>
      _$PreviewPrescriptionRequestFromJson(json);

  final bool diagnosis;
  final SigningChoice signing;

  Map<String, Object?> toJson() => _$PreviewPrescriptionRequestToJson(this);
}
