// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum MessagePlaceholderKey {
  @JsonValue('name')
  name('name'),
  @JsonValue('day')
  day('day'),
  @JsonValue('time')
  time('time'),
  @JsonValue('new_time')
  newTime('new_time'),
  @JsonValue('doctor')
  doctor('doctor'),
  @JsonValue('clinic')
  clinic('clinic'),
  @JsonValue('branch')
  branch('branch'),
  @JsonValue('branch_phone')
  branchPhone('branch_phone');

  const MessagePlaceholderKey(this.json);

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
