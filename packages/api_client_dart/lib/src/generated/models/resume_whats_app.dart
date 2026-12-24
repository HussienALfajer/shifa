// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'resume_whats_app.g.dart';

@JsonSerializable()
class ResumeWhatsApp {
  const ResumeWhatsApp({required this.commandId, required this.expectVersion});

  factory ResumeWhatsApp.fromJson(Map<String, Object?> json) =>
      _$ResumeWhatsAppFromJson(json);

  final String commandId;
  final int expectVersion;

  Map<String, Object?> toJson() => _$ResumeWhatsAppToJson(this);
}
