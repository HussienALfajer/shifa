// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum MouthArea {
  @JsonValue('mouth')
  mouth('mouth'),
  @JsonValue('upper')
  upper('upper'),
  @JsonValue('lower')
  lower('lower'),
  @JsonValue('q1')
  q1('q1'),
  @JsonValue('q2')
  q2('q2'),
  @JsonValue('q3')
  q3('q3'),
  @JsonValue('q4')
  q4('q4');

  const MouthArea(this.json);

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
