// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'installment_call.dart';

part 'installment_call_result.g.dart';

@JsonSerializable()
class InstallmentCallResult {
  const InstallmentCallResult({
    required this.installmentId,
    required this.lastCall,
  });

  factory InstallmentCallResult.fromJson(Map<String, Object?> json) =>
      _$InstallmentCallResultFromJson(json);

  final String installmentId;
  final InstallmentCall lastCall;

  Map<String, Object?> toJson() => _$InstallmentCallResultToJson(this);
}
