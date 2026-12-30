// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum PlanCopyWhyNot {
  @JsonValue('other_adult')
  otherAdult('other_adult'),
  @JsonValue('guardian_needed')
  guardianNeeded('guardian_needed'),
  @JsonValue('phone_unproven')
  phoneUnproven('phone_unproven'),
  @JsonValue('call_clinic')
  callClinic('call_clinic'),
  @JsonValue('expired')
  expired('expired'),
  @JsonValue('newer_not_sent')
  newerNotSent('newer_not_sent'),
  @JsonValue('stopped')
  stopped('stopped');

  const PlanCopyWhyNot(this.json);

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
