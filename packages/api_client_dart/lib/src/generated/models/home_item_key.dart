// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum HomeItemKey {
  @JsonValue('own_drawer')
  ownDrawer('own_drawer'),
  @JsonValue('unsigned')
  unsigned('unsigned'),
  @JsonValue('own_moving')
  ownMoving('own_moving'),
  @JsonValue('drawers')
  drawers('drawers'),
  @JsonValue('rates_stale')
  ratesStale('rates_stale'),
  @JsonValue('requests')
  requests('requests'),
  @JsonValue('moving')
  moving('moving'),
  @JsonValue('messages')
  messages('messages'),
  @JsonValue('follow_ups')
  followUps('follow_ups'),
  @JsonValue('overdue')
  overdue('overdue'),
  @JsonValue('statements')
  statements('statements'),
  @JsonValue('late_visits')
  lateVisits('late_visits');

  const HomeItemKey(this.json);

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
