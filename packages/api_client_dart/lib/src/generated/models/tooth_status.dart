// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothStatus {
  @JsonValue('finding')
  finding('finding'),
  @JsonValue('planned')
  planned('planned'),
  @JsonValue('done_here')
  doneHere('done_here'),
  @JsonValue('existing')
  existing('existing'),
  @JsonValue('here_before')
  hereBefore('here_before'),
  @JsonValue('elsewhere')
  elsewhere('elsewhere');

  const ToothStatus(this.json);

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
