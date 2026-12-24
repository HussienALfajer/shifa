// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'whats_app_version.g.dart';

@JsonSerializable()
class WhatsAppVersion {
  const WhatsAppVersion({required this.expectVersion});

  factory WhatsAppVersion.fromJson(Map<String, Object?> json) =>
      _$WhatsAppVersionFromJson(json);

  final int expectVersion;

  Map<String, Object?> toJson() => _$WhatsAppVersionToJson(this);
}
