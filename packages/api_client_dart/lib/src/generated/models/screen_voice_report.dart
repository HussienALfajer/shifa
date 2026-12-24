// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_report.dart';
import 'sound_report.dart';

part 'screen_voice_report.g.dart';

@JsonSerializable()
class ScreenVoiceReport {
  const ScreenVoiceReport({required this.results, required this.sound});

  factory ScreenVoiceReport.fromJson(Map<String, Object?> json) =>
      _$ScreenVoiceReportFromJson(json);

  final List<CallReport> results;
  final SoundReport sound;

  Map<String, Object?> toJson() => _$ScreenVoiceReportToJson(this);
}
