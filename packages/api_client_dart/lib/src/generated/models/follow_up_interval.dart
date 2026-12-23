// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum FollowUpInterval {
  @JsonValue('1w')
  value1w('1w'),
  @JsonValue('2w')
  value2w('2w'),
  @JsonValue('1m')
  value1m('1m'),
  @JsonValue('3m')
  value3m('3m'),
  @JsonValue('other')
  other('other');

  const FollowUpInterval(this.json);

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
