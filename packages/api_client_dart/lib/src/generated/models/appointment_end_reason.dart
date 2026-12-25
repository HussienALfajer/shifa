// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AppointmentEndReason {
  @JsonValue('patient_request')
  patientRequest('patient_request'),
  @JsonValue('clinic')
  clinic('clinic'),
  @JsonValue('doctor_leave')
  doctorLeave('doctor_leave'),
  @JsonValue('other')
  other('other'),
  @JsonValue('declined')
  declined('declined'),
  @JsonValue('unanswered')
  unanswered('unanswered'),
  @JsonValue('move_ended')
  moveEnded('move_ended');

  const AppointmentEndReason(this.json);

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
