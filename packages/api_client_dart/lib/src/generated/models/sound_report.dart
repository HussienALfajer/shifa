// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'sound_report_state.dart';

part 'sound_report.g.dart';

@JsonSerializable()
class SoundReport {
  const SoundReport({
    required this.packVersion,
    required this.percent,
    required this.state,
  });

  factory SoundReport.fromJson(Map<String, Object?> json) =>
      _$SoundReportFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? packVersion;
  @JsonKey(includeIfNull: true)
  final int? percent;
  final SoundReportState state;

  Map<String, Object?> toJson() => _$SoundReportToJson(this);
}
