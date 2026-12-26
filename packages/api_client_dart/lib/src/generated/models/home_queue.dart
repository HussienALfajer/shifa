// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'home_queue.g.dart';

@JsonSerializable()
class HomeQueue {
  const HomeQueue({
    required this.avgWaitMinutes,
    required this.done,
    required this.inRoom,
    required this.nextAt,
    required this.noShow,
    required this.toCome,
    required this.waiting,
    required this.working,
  });

  factory HomeQueue.fromJson(Map<String, Object?> json) =>
      _$HomeQueueFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? avgWaitMinutes;
  final int done;
  final int inRoom;
  @JsonKey(includeIfNull: true)
  final DateTime? nextAt;
  @JsonKey(includeIfNull: true)
  final int? noShow;
  final int toCome;
  final int waiting;
  final bool working;

  Map<String, Object?> toJson() => _$HomeQueueToJson(this);
}
