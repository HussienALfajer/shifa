// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'returned_paper.dart';

part 'return_verification_request.g.dart';

@JsonSerializable()
class ReturnVerificationRequest {
  const ReturnVerificationRequest({
    required this.commandId,
    required this.expectVersion,
    required this.papers,
  });

  factory ReturnVerificationRequest.fromJson(Map<String, Object?> json) =>
      _$ReturnVerificationRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final List<ReturnedPaper> papers;

  Map<String, Object?> toJson() => _$ReturnVerificationRequestToJson(this);
}
