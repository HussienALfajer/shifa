// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'cancel_consent_request.g.dart';

@JsonSerializable()
class CancelConsentRequest {
  const CancelConsentRequest({
    required this.commandId,
    required this.expectVersion,
    required this.reason,
  });

  factory CancelConsentRequest.fromJson(Map<String, Object?> json) =>
      _$CancelConsentRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final String reason;

  Map<String, Object?> toJson() => _$CancelConsentRequestToJson(this);
}
