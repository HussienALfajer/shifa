// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'stop_verification_request.g.dart';

@JsonSerializable()
class StopVerificationRequest {
  const StopVerificationRequest({
    required this.commandId,
    required this.expectVersion,
    required this.reason,
  });

  factory StopVerificationRequest.fromJson(Map<String, Object?> json) =>
      _$StopVerificationRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final String reason;

  Map<String, Object?> toJson() => _$StopVerificationRequestToJson(this);
}
