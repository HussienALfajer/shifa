// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'whats_app_opt_ins.g.dart';

@JsonSerializable()
class WhatsAppOptIns {
  const WhatsAppOptIns({
    required this.count,
    required this.lastWeek,
    required this.ofActivePatients,
  });

  factory WhatsAppOptIns.fromJson(Map<String, Object?> json) =>
      _$WhatsAppOptInsFromJson(json);

  final int count;
  final int lastWeek;
  final int ofActivePatients;

  Map<String, Object?> toJson() => _$WhatsAppOptInsToJson(this);
}
