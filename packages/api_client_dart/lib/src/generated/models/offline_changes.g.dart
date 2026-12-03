// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineChanges _$OfflineChangesFromJson(Map<String, dynamic> json) =>
    OfflineChanges(
      changes: (json['changes'] as List<dynamic>)
          .map((e) => OfflineChange.fromJson(e as Map<String, dynamic>))
          .toList(),
      cursor: json['cursor'] as OfflineCursor,
      more: json['more'] as bool,
      now: DateTime.parse(json['now'] as String),
    );

Map<String, dynamic> _$OfflineChangesToJson(OfflineChanges instance) =>
    <String, dynamic>{
      'changes': instance.changes,
      'cursor': instance.cursor,
      'more': instance.more,
      'now': instance.now.toIso8601String(),
    };
