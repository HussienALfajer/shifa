// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'public_day.dart';
import 'public_queue.dart';

part 'public_free_day.g.dart';

@JsonSerializable()
class PublicFreeDay {
  const PublicFreeDay({
    required this.closed,
    required this.date,
    required this.queues,
    required this.times,
  });

  factory PublicFreeDay.fromJson(Map<String, Object?> json) =>
      _$PublicFreeDayFromJson(json);

  final bool closed;
  final PublicDay date;
  final List<PublicQueue> queues;
  final List<DateTime> times;

  Map<String, Object?> toJson() => _$PublicFreeDayToJson(this);
}
