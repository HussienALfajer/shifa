// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum PlanAction {
  @JsonValue('write')
  write('write'),
  @JsonValue('offer')
  offer('offer'),
  @JsonValue('answer')
  answer('answer'),
  @JsonValue('send')
  send('send'),
  @JsonValue('stop')
  stop('stop'),
  @JsonValue('take_over')
  takeOver('take_over'),
  @JsonValue('agree')
  agree('agree'),
  @JsonValue('reduce')
  reduce('reduce');

  const PlanAction(this.json);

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
