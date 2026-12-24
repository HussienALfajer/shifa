// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum SoundStateName {
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonValue('on')
  valueOn('on'),
  @JsonValue('blocked')
  blocked('blocked'),
  @JsonValue('downloading')
  downloading('downloading'),
  @JsonValue('quiet')
  quiet('quiet'),
  @JsonValue('muted')
  muted('muted'),
  @JsonValue('show_only')
  showOnly('show_only'),
  @JsonValue('off')
  off('off'),
  @JsonValue('unknown')
  unknown('unknown');

  const SoundStateName(this.json);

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
