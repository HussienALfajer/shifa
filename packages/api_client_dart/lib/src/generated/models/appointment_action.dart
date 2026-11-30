// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AppointmentAction {
  @JsonValue('created')
  created('created'),
  @JsonValue('overbooked')
  overbooked('overbooked'),
  @JsonValue('rescheduled')
  rescheduled('rescheduled'),
  @JsonValue('confirmed')
  confirmed('confirmed'),
  @JsonValue('cancelled')
  cancelled('cancelled'),
  @JsonValue('moved_chart')
  movedChart('moved_chart');

  const AppointmentAction(this.json);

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
