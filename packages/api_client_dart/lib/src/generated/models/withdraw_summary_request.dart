// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'withdraw_summary_request.g.dart';

@JsonSerializable()
class WithdrawSummaryRequest {
  const WithdrawSummaryRequest({
    required this.commandId,
    required this.expectVersion,
  });

  factory WithdrawSummaryRequest.fromJson(Map<String, Object?> json) =>
      _$WithdrawSummaryRequestFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$WithdrawSummaryRequestToJson(this);
}
