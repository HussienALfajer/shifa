// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'send_summary_request.g.dart';

@JsonSerializable()
class SendSummaryRequest {
  const SendSummaryRequest({
    required this.commandId,
    required this.expectVersion,
    required this.followUp,
    required this.found,
    required this.todo,
  });

  factory SendSummaryRequest.fromJson(Map<String, Object?> json) =>
      _$SendSummaryRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final String followUp;
  final String found;
  final String todo;

  Map<String, Object?> toJson() => _$SendSummaryRequestToJson(this);
}
