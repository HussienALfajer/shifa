// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_record.g.dart';

@JsonSerializable()
class PlanRecord {
  const PlanRecord({required this.recordIds, required this.serviceId});

  factory PlanRecord.fromJson(Map<String, Object?> json) =>
      _$PlanRecordFromJson(json);

  final List<String> recordIds;
  final String serviceId;

  Map<String, Object?> toJson() => _$PlanRecordToJson(this);
}
