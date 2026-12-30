// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum PatientMovementKind {
  @JsonValue('invoice')
  invoice('invoice'),
  @JsonValue('receipt')
  receipt('receipt'),
  @JsonValue('deposit')
  deposit('deposit'),
  @JsonValue('refund')
  refund('refund'),

  /// The name has been replaced because it contains a keyword. Original name: `void`.
  @JsonValue('void')
  valueVoid('void'),
  @JsonValue('credit_applied')
  creditApplied('credit_applied'),
  @JsonValue('reduction')
  reduction('reduction');

  const PatientMovementKind(this.json);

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
