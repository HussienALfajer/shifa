// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AppointmentStatus {
  @JsonValue('booked')
  booked('booked'),
  @JsonValue('confirmed')
  confirmed('confirmed'),
  @JsonValue('waiting')
  waiting('waiting'),
  @JsonValue('in_room')
  inRoom('in_room'),
  @JsonValue('done')
  done('done'),
  @JsonValue('no_show')
  noShow('no_show'),
  @JsonValue('cancelled')
  cancelled('cancelled');

  const AppointmentStatus(this.json);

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
