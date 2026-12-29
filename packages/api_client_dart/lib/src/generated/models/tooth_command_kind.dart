// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ToothCommandKind {
  @JsonValue('add')
  add('add'),
  @JsonValue('change')
  change('change'),
  @JsonValue('remove')
  remove('remove'),
  @JsonValue('mark_done')
  markDone('mark_done'),
  @JsonValue('mark_wrong')
  markWrong('mark_wrong'),
  @JsonValue('note')
  note('note'),
  @JsonValue('diagnosis')
  diagnosis('diagnosis'),
  @JsonValue('dentition')
  dentition('dentition'),
  @JsonValue('undo')
  undo('undo'),
  @JsonValue('set_aside')
  setAside('set_aside'),
  @JsonValue('settle')
  settle('settle');

  const ToothCommandKind(this.json);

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
