// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_screen_call.dart';
import 'screen_device_kind.dart';
import 'screen_item_ref.dart';
import 'screen_list_status.dart';
import 'screen_show_by.dart';
import 'sound_state.dart';

part 'queue_screen.g.dart';

@JsonSerializable()
class QueueScreen {
  const QueueScreen({
    required this.branchId,
    required this.deviceKind,
    required this.id,
    required this.lastCall,
    required this.lastSeenAt,
    required this.members,
    required this.name,
    required this.pairedAt,
    required this.rooms,
    required this.showBy,
    required this.sound,
    required this.status,
    required this.updatedAt,
  });

  factory QueueScreen.fromJson(Map<String, Object?> json) =>
      _$QueueScreenFromJson(json);

  final String branchId;
  @JsonKey(includeIfNull: true)
  final ScreenDeviceKind? deviceKind;
  final String id;
  @JsonKey(includeIfNull: true)
  final QueueScreenCall? lastCall;
  @JsonKey(includeIfNull: true)
  final DateTime? lastSeenAt;
  final List<ScreenItemRef> members;
  final String name;
  @JsonKey(includeIfNull: true)
  final DateTime? pairedAt;
  final List<ScreenItemRef> rooms;
  final ScreenShowBy showBy;
  final SoundState sound;
  final ScreenListStatus status;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$QueueScreenToJson(this);
}
