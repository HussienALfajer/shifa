// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum WhatsAppStateName {
  @JsonValue('not_included')
  notIncluded('not_included'),
  @JsonValue('not_linked')
  notLinked('not_linked'),
  @JsonValue('scanning')
  scanning('scanning'),
  @JsonValue('linking')
  linking('linking'),
  @JsonValue('linked')
  linked('linked'),
  @JsonValue('unlinked_by_phone')
  unlinkedByPhone('unlinked_by_phone'),
  @JsonValue('paused')
  paused('paused'),
  @JsonValue('awaiting_resume')
  awaitingResume('awaiting_resume'),
  @JsonValue('gateway_down')
  gatewayDown('gateway_down'),
  @JsonValue('stopped_by_platform')
  stoppedByPlatform('stopped_by_platform');

  const WhatsAppStateName(this.json);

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
