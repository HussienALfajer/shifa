// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'whats_app_cause_kind.dart';

part 'whats_app_state_cause.g.dart';

@JsonSerializable()
class WhatsAppStateCause {
  const WhatsAppStateCause({
    required this.at,
    required this.kind,
    required this.note,
  });

  factory WhatsAppStateCause.fromJson(Map<String, Object?> json) =>
      _$WhatsAppStateCauseFromJson(json);

  final DateTime at;
  final WhatsAppCauseKind kind;
  @JsonKey(includeIfNull: true)
  final String? note;

  Map<String, Object?> toJson() => _$WhatsAppStateCauseToJson(this);
}
