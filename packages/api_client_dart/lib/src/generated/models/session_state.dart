// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum SessionState {
  @JsonValue('open')
  open('open'),
  @JsonValue('counting')
  counting('counting'),
  @JsonValue('awaiting_approval')
  awaitingApproval('awaiting_approval'),
  @JsonValue('closed')
  closed('closed'),
  @JsonValue('not_closed')
  notClosed('not_closed');

  const SessionState(this.json);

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
