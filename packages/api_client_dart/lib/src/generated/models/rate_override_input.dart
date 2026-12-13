// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'override_reason_code.dart';

part 'rate_override_input.g.dart';

@JsonSerializable()
class RateOverrideInput {
  const RateOverrideInput({required this.rate, required this.reasonCode});

  factory RateOverrideInput.fromJson(Map<String, Object?> json) =>
      _$RateOverrideInputFromJson(json);

  final String rate;
  final OverrideReasonCode reasonCode;

  Map<String, Object?> toJson() => _$RateOverrideInputToJson(this);
}
