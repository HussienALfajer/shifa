// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'alert_chip_kind.dart';
import 'alert_severity.dart';
import 'history_source.dart';

part 'alert_chip.g.dart';

@JsonSerializable()
class AlertChip {
  const AlertChip({
    required this.detail,
    required this.historyItemId,
    required this.kind,
    required this.label,
    required this.severity,
    required this.source,
  });

  factory AlertChip.fromJson(Map<String, Object?> json) =>
      _$AlertChipFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? detail;
  @JsonKey(includeIfNull: true)
  final String? historyItemId;
  final AlertChipKind kind;
  @JsonKey(includeIfNull: true)
  final String? label;
  final AlertSeverity severity;
  @JsonKey(includeIfNull: true)
  final HistorySource? source;

  Map<String, Object?> toJson() => _$AlertChipToJson(this);
}
