// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';

part 'lab_cost_request.g.dart';

@JsonSerializable()
class LabCostRequest {
  const LabCostRequest({required this.amount, required this.expectVersion});

  factory LabCostRequest.fromJson(Map<String, Object?> json) =>
      _$LabCostRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final AmountMinor? amount;
  final int expectVersion;

  Map<String, Object?> toJson() => _$LabCostRequestToJson(this);
}
