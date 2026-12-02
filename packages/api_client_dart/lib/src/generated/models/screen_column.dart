// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'screen_column_state.dart';

part 'screen_column.g.dart';

@JsonSerializable()
class ScreenColumn {
  const ScreenColumn({
    required this.delayMinutes,
    required this.doctorName,
    required this.label,
    required this.next,
    required this.nowNumber,
    required this.startsAt,
    required this.state,
    required this.waitingCount,
  });

  factory ScreenColumn.fromJson(Map<String, Object?> json) =>
      _$ScreenColumnFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? delayMinutes;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  final String label;
  final List<int> next;
  @JsonKey(includeIfNull: true)
  final int? nowNumber;
  @JsonKey(includeIfNull: true)
  final DateTime? startsAt;
  final ScreenColumnState state;
  final int waitingCount;

  Map<String, Object?> toJson() => _$ScreenColumnToJson(this);
}
