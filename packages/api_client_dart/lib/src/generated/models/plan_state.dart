// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum PlanState {
  @JsonValue('draft')
  draft('draft'),
  @JsonValue('offered')
  offered('offered'),
  @JsonValue('accepted')
  accepted('accepted'),

  /// The name has been replaced because it contains a keyword. Original name: `part`.
  @JsonValue('part')
  valuePart('part'),
  @JsonValue('declined')
  declined('declined'),
  @JsonValue('expired')
  expired('expired'),
  @JsonValue('completed')
  completed('completed'),
  @JsonValue('stopped')
  stopped('stopped');

  const PlanState(this.json);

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
