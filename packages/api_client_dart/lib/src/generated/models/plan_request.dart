// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'plan_installment_input.dart';

part 'plan_request.g.dart';

@JsonSerializable()
class PlanRequest {
  const PlanRequest({
    required this.downPayment,
    required this.expectVersion,
    required this.installments,
  });

  factory PlanRequest.fromJson(Map<String, Object?> json) =>
      _$PlanRequestFromJson(json);

  final String downPayment;
  final int expectVersion;
  final List<PlanInstallmentInput> installments;

  Map<String, Object?> toJson() => _$PlanRequestToJson(this);
}
