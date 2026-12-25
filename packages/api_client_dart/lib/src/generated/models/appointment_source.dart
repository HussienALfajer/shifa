// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AppointmentSource {
  @JsonValue('phone')
  phone('phone'),
  @JsonValue('in_person')
  inPerson('in_person'),
  @JsonValue('walk_in')
  walkIn('walk_in'),
  @JsonValue('web')
  web('web'),
  @JsonValue('app')
  app('app');

  const AppointmentSource(this.json);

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
