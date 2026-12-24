// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'installment_call_outcome.dart';

part 'installment_call_request.g.dart';

@JsonSerializable()
class InstallmentCallRequest {
  const InstallmentCallRequest({
    required this.commandId,
    required this.result,
    this.promisedOn,
  });

  factory InstallmentCallRequest.fromJson(Map<String, Object?> json) =>
      _$InstallmentCallRequestFromJson(json);

  final String commandId;
  @JsonKey(includeIfNull: false)
  final String? promisedOn;
  final InstallmentCallOutcome result;

  Map<String, Object?> toJson() => _$InstallmentCallRequestToJson(this);
}
