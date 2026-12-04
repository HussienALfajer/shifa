// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_conflict_detail.g.dart';

@JsonSerializable()
class OfflineConflictDetail {
  const OfflineConflictDetail({
    required this.at,
    required this.byName,
    required this.deviceLabel,
  });

  factory OfflineConflictDetail.fromJson(Map<String, Object?> json) =>
      _$OfflineConflictDetailFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? deviceLabel;

  Map<String, Object?> toJson() => _$OfflineConflictDetailToJson(this);
}
