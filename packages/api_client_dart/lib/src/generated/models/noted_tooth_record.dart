// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'noted_tooth_record.g.dart';

@JsonSerializable()
class NotedToothRecord {
  const NotedToothRecord({required this.recordId, required this.version});

  factory NotedToothRecord.fromJson(Map<String, Object?> json) =>
      _$NotedToothRecordFromJson(json);

  final String recordId;
  final int version;

  Map<String, Object?> toJson() => _$NotedToothRecordToJson(this);
}
