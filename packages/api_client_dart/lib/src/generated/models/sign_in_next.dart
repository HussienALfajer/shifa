// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum SignInNext {
  @JsonValue('open')
  open('open'),
  @JsonValue('birth_year')
  birthYear('birth_year'),
  @JsonValue('restore')
  restore('restore'),
  @JsonValue('waiting')
  waiting('waiting'),
  @JsonValue('stopped')
  stopped('stopped');

  const SignInNext(this.json);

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
