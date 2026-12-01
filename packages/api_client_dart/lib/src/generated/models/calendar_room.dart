// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_card.dart';
import 'calendar_span.dart';
import 'room_kind.dart';

part 'calendar_room.g.dart';

@JsonSerializable()
class CalendarRoom {
  const CalendarRoom({
    required this.appointments,
    required this.id,
    required this.kind,
    required this.name,
    required this.order,
    required this.span,
  });

  factory CalendarRoom.fromJson(Map<String, Object?> json) =>
      _$CalendarRoomFromJson(json);

  final List<CalendarCard> appointments;
  final String id;
  final RoomKind kind;
  final String name;
  final int order;
  @JsonKey(includeIfNull: true)
  final CalendarSpan? span;

  Map<String, Object?> toJson() => _$CalendarRoomToJson(this);
}
