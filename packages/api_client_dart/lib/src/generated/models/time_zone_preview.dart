// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'time_zone_preview.g.dart';

@JsonSerializable()
class TimeZonePreview {
  const TimeZonePreview({
    required this.futureCount,
    required this.offsetDiffers,
    required this.outsideHoursCount,
  });

  factory TimeZonePreview.fromJson(Map<String, Object?> json) =>
      _$TimeZonePreviewFromJson(json);

  final int futureCount;
  final bool offsetDiffers;
  final int outsideHoursCount;

  Map<String, Object?> toJson() => _$TimeZonePreviewToJson(this);
}
