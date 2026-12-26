// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum WebDeletionNext {
  @JsonValue('birth_year')
  birthYear('birth_year'),
  @JsonValue('reception')
  reception('reception'),
  @JsonValue('appointments')
  appointments('appointments'),
  @JsonValue('confirm')
  confirm('confirm'),
  @JsonValue('waiting')
  waiting('waiting'),
  @JsonValue('stopped')
  stopped('stopped'),
  @JsonValue('no_account')
  noAccount('no_account'),
  @JsonValue('done')
  done('done');

  const WebDeletionNext(this.json);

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
