// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'installment_call_outcome.dart';

part 'installment_call.g.dart';

@JsonSerializable()
class InstallmentCall {
  const InstallmentCall({
    required this.at,
    required this.byName,
    required this.promisedOn,
    required this.result,
  });

  factory InstallmentCall.fromJson(Map<String, Object?> json) =>
      _$InstallmentCallFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? promisedOn;
  final InstallmentCallOutcome result;

  Map<String, Object?> toJson() => _$InstallmentCallToJson(this);
}
