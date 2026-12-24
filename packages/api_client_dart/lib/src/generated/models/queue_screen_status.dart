// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_screen_call.dart';
import 'queue_screen_state.dart';
import 'sound_state.dart';

part 'queue_screen_status.g.dart';

@JsonSerializable()
class QueueScreenStatus {
  const QueueScreenStatus({
    required this.id,
    required this.lastCall,
    required this.lastSeenAt,
    required this.name,
    required this.sound,
    required this.status,
  });

  factory QueueScreenStatus.fromJson(Map<String, Object?> json) =>
      _$QueueScreenStatusFromJson(json);

  final String id;
  @JsonKey(includeIfNull: true)
  final QueueScreenCall? lastCall;
  @JsonKey(includeIfNull: true)
  final DateTime? lastSeenAt;
  final String name;
  final SoundState sound;
  final QueueScreenState status;

  Map<String, Object?> toJson() => _$QueueScreenStatusToJson(this);
}
