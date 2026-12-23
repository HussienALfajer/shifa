// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum UncheckedCause {
  @JsonValue('free_text')
  freeText('free_text'),
  @JsonValue('no_group')
  noGroup('no_group'),
  @JsonValue('allergy_not_recorded')
  allergyNotRecorded('allergy_not_recorded'),
  @JsonValue('list_hidden')
  listHidden('list_hidden'),
  @JsonValue('unknown_agent')
  unknownAgent('unknown_agent');

  const UncheckedCause(this.json);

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
