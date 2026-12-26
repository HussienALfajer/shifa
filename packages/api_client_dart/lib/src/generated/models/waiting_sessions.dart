// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'session.dart';

part 'waiting_sessions.g.dart';

@JsonSerializable()
class WaitingSessions {
  const WaitingSessions({required this.sessions});

  factory WaitingSessions.fromJson(Map<String, Object?> json) =>
      _$WaitingSessionsFromJson(json);

  final List<Session> sessions;

  Map<String, Object?> toJson() => _$WaitingSessionsToJson(this);
}
