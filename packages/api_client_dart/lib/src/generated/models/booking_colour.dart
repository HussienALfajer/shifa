// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum BookingColour {
  @JsonValue('teal')
  teal('teal'),
  @JsonValue('blue')
  blue('blue'),
  @JsonValue('indigo')
  indigo('indigo'),
  @JsonValue('plum')
  plum('plum'),
  @JsonValue('rose')
  rose('rose'),
  @JsonValue('amber')
  amber('amber'),
  @JsonValue('olive')
  olive('olive'),
  @JsonValue('slate')
  slate('slate');

  const BookingColour(this.json);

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
