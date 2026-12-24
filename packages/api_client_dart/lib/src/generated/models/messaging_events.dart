// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'messaging_event_item.dart';
import 'messaging_quiet_hours.dart';
import 'whats_app_state_name.dart';

part 'messaging_events.g.dart';

@JsonSerializable()
class MessagingEvents {
  const MessagingEvents({
    required this.items,
    required this.quiet,
    required this.version,
    required this.whatsapp,
  });

  factory MessagingEvents.fromJson(Map<String, Object?> json) =>
      _$MessagingEventsFromJson(json);

  final List<MessagingEventItem> items;
  final MessagingQuietHours quiet;
  final int version;
  final WhatsAppStateName whatsapp;

  Map<String, Object?> toJson() => _$MessagingEventsToJson(this);
}
