// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum HistoryType {
  @JsonValue('allergy')
  allergy('allergy'),
  @JsonValue('chronic')
  chronic('chronic'),
  @JsonValue('medication')
  medication('medication'),
  @JsonValue('surgery')
  surgery('surgery'),
  @JsonValue('family')
  family('family'),
  @JsonValue('social')
  social('social'),
  @JsonValue('pregnancy')
  pregnancy('pregnancy'),
  @JsonValue('blood_group')
  bloodGroup('blood_group');

  const HistoryType(this.json);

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
