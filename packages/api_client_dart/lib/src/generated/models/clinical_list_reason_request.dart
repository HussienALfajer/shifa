// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_list_reason_request.g.dart';

@JsonSerializable()
class ClinicalListReasonRequest {
  const ClinicalListReasonRequest({required this.reason});

  factory ClinicalListReasonRequest.fromJson(Map<String, Object?> json) =>
      _$ClinicalListReasonRequestFromJson(json);

  final String reason;

  Map<String, Object?> toJson() => _$ClinicalListReasonRequestToJson(this);
}
