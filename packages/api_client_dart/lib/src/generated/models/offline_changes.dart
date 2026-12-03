// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_change.dart';
import 'offline_cursor.dart';

part 'offline_changes.g.dart';

@JsonSerializable()
class OfflineChanges {
  const OfflineChanges({
    required this.changes,
    required this.cursor,
    required this.more,
    required this.now,
  });

  factory OfflineChanges.fromJson(Map<String, Object?> json) =>
      _$OfflineChangesFromJson(json);

  final List<OfflineChange> changes;
  final OfflineCursor cursor;
  final bool more;
  final DateTime now;

  Map<String, Object?> toJson() => _$OfflineChangesToJson(this);
}
