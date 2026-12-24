// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'message_event.dart';

part 'messaging_event_item.g.dart';

@JsonSerializable()
class MessagingEventItem {
  const MessagingEventItem({
    required this.event,
    required this.lockedOn,
    required this.onValue,
    required this.waiting,
    required this.wordings,
  });

  factory MessagingEventItem.fromJson(Map<String, Object?> json) =>
      _$MessagingEventItemFromJson(json);

  final MessageEvent event;
  final bool lockedOn;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;
  final int waiting;
  final int wordings;

  Map<String, Object?> toJson() => _$MessagingEventItemToJson(this);
}
