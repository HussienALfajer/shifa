// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'app_config.g.dart';

@JsonSerializable()
class AppConfig {
  const AppConfig({
    required this.latest,
    required this.maintenanceUntil,
    required this.oldest,
    required this.supportPhone,
    this.minSdk,
  });

  factory AppConfig.fromJson(Map<String, Object?> json) =>
      _$AppConfigFromJson(json);

  final String latest;
  @JsonKey(includeIfNull: true)
  final DateTime? maintenanceUntil;
  @JsonKey(includeIfNull: false)
  final int? minSdk;
  final String oldest;
  @JsonKey(includeIfNull: true)
  final String? supportPhone;

  Map<String, Object?> toJson() => _$AppConfigToJson(this);
}
