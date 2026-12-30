// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'stop_item.dart';
import 'stop_part.dart';
import 'stop_schedule_row.dart';
import 'stop_versions.dart';

part 'stop_preview.g.dart';

@JsonSerializable()
class StopPreview {
  const StopPreview({
    required this.cancelled,
    required this.mayRefund,
    required this.parts,
    required this.reduced,
    required this.schedule,
    required this.versions,
  });

  factory StopPreview.fromJson(Map<String, Object?> json) =>
      _$StopPreviewFromJson(json);

  final List<StopItem> cancelled;
  final bool mayRefund;
  final List<StopPart> parts;
  final List<StopItem> reduced;
  final List<StopScheduleRow> schedule;
  final StopVersions versions;

  Map<String, Object?> toJson() => _$StopPreviewToJson(this);
}
