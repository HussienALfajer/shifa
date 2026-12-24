// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'switch_messaging_event.g.dart';

@JsonSerializable()
class SwitchMessagingEvent {
  const SwitchMessagingEvent({
    required this.commandId,
    required this.expectVersion,
    required this.onValue,
  });

  factory SwitchMessagingEvent.fromJson(Map<String, Object?> json) =>
      _$SwitchMessagingEventFromJson(json);

  final String commandId;
  final int expectVersion;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;

  Map<String, Object?> toJson() => _$SwitchMessagingEventToJson(this);
}
