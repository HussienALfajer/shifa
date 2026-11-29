// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum MergeField {
  @JsonValue('givenName')
  givenName('givenName'),
  @JsonValue('fatherName')
  fatherName('fatherName'),
  @JsonValue('familyName')
  familyName('familyName'),
  @JsonValue('motherName')
  motherName('motherName'),
  @JsonValue('contactPhone')
  contactPhone('contactPhone'),
  @JsonValue('secondPhone')
  secondPhone('secondPhone'),
  @JsonValue('sex')
  sex('sex'),
  @JsonValue('birthDate')
  birthDate('birthDate'),
  @JsonValue('previousFileNumber')
  previousFileNumber('previousFileNumber');

  const MergeField(this.json);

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
