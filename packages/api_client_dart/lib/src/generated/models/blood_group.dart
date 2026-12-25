// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum BloodGroup {
  /// Incorrect name has been replaced. Original name: `A+`.
  @JsonValue('A+')
  undefined0('A+'),
  @JsonValue('A-')
  a('A-'),

  /// Incorrect name has been replaced. Original name: `B+`.
  @JsonValue('B+')
  undefined1('B+'),
  @JsonValue('B-')
  b('B-'),

  /// Incorrect name has been replaced. Original name: `AB+`.
  @JsonValue('AB+')
  undefined2('AB+'),
  @JsonValue('AB-')
  ab('AB-'),

  /// Incorrect name has been replaced. Original name: `O+`.
  @JsonValue('O+')
  undefined3('O+'),
  @JsonValue('O-')
  o('O-'),
  @JsonValue('unknown')
  unknown('unknown');

  const BloodGroup(this.json);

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
