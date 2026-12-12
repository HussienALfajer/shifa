// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'session.dart';
import 'session_last_close.dart';
import 'session_movement.dart';

part 'my_session.g.dart';

@JsonSerializable()
class MySession {
  const MySession({
    required this.lastClose,
    required this.movements,
    required this.session,
  });

  factory MySession.fromJson(Map<String, Object?> json) =>
      _$MySessionFromJson(json);

  @JsonKey(includeIfNull: true)
  final SessionLastClose? lastClose;
  final List<SessionMovement> movements;
  @JsonKey(includeIfNull: true)
  final Session? session;

  Map<String, Object?> toJson() => _$MySessionToJson(this);
}
