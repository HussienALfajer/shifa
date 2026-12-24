// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum SessionMovementKind {
  @JsonValue('sale')
  sale('sale'),
  @JsonValue('refund')
  refund('refund'),
  @JsonValue('expense')
  expense('expense'),
  @JsonValue('safe_deposit')
  safeDeposit('safe_deposit'),
  @JsonValue('float_adjustment')
  floatAdjustment('float_adjustment'),
  @JsonValue('change')
  change('change'),
  @JsonValue('doctor_payout')
  doctorPayout('doctor_payout');

  const SessionMovementKind(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
