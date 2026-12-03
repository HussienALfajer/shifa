// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_change_data_sealed.dart';
import 'offline_change_entity.dart';
import 'offline_change_op.dart';

part 'offline_change.g.dart';

@JsonSerializable()
class OfflineChange {
  const OfflineChange({
    required this.data,
    required this.entity,
    required this.id,
    required this.op,
  });

  factory OfflineChange.fromJson(Map<String, Object?> json) =>
      _$OfflineChangeFromJson(json);

  @JsonKey(includeIfNull: true)
  final OfflineChangeDataSealed? data;
  final OfflineChangeEntity entity;
  final String id;
  final OfflineChangeOp op;

  Map<String, Object?> toJson() => _$OfflineChangeToJson(this);
}
