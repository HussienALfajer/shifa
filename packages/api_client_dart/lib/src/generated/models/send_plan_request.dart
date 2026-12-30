// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'send_plan_request.g.dart';

@JsonSerializable()
class SendPlanRequest {
  const SendPlanRequest({
    required this.commandId,
    required this.expectVersion,
    required this.offerNumber,
  });

  factory SendPlanRequest.fromJson(Map<String, Object?> json) =>
      _$SendPlanRequestFromJson(json);

  final String commandId;
  final int expectVersion;
  final String offerNumber;

  Map<String, Object?> toJson() => _$SendPlanRequestToJson(this);
}
