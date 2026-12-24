// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'seen_safety.dart';

part 'acknowledge_allergy_request.g.dart';

@JsonSerializable()
class AcknowledgeAllergyRequest {
  const AcknowledgeAllergyRequest({
    required this.expectVersion,
    required this.reason,
    required this.seen,
  });

  factory AcknowledgeAllergyRequest.fromJson(Map<String, Object?> json) =>
      _$AcknowledgeAllergyRequestFromJson(json);

  final int expectVersion;
  final String reason;
  final SeenSafety seen;

  Map<String, Object?> toJson() => _$AcknowledgeAllergyRequestToJson(this);
}
