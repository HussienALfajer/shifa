// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_entry_type.g.dart';

@JsonSerializable()
class QueueEntryType {
  const QueueEntryType({required this.id, required this.name});

  factory QueueEntryType.fromJson(Map<String, Object?> json) =>
      _$QueueEntryTypeFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$QueueEntryTypeToJson(this);
}
