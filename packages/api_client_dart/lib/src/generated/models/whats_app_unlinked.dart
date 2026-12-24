// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'whats_app_state.dart';

part 'whats_app_unlinked.g.dart';

@JsonSerializable()
class WhatsAppUnlinked {
  const WhatsAppUnlinked({required this.movedToTasks, required this.whatsapp});

  factory WhatsAppUnlinked.fromJson(Map<String, Object?> json) =>
      _$WhatsAppUnlinkedFromJson(json);

  final int movedToTasks;
  final WhatsAppState whatsapp;

  Map<String, Object?> toJson() => _$WhatsAppUnlinkedToJson(this);
}
