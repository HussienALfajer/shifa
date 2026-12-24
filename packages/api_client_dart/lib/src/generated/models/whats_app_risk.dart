// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'whats_app_risk_point.dart';

part 'whats_app_risk.g.dart';

@JsonSerializable()
class WhatsAppRisk {
  const WhatsAppRisk({required this.points, required this.version});

  factory WhatsAppRisk.fromJson(Map<String, Object?> json) =>
      _$WhatsAppRiskFromJson(json);

  final List<WhatsAppRiskPoint> points;
  final int version;

  Map<String, Object?> toJson() => _$WhatsAppRiskToJson(this);
}
