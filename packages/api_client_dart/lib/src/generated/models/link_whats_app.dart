// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'link_whats_app.g.dart';

@JsonSerializable()
class LinkWhatsApp {
  const LinkWhatsApp({
    required this.commandId,
    required this.replace,
    required this.riskVersion,
  });

  factory LinkWhatsApp.fromJson(Map<String, Object?> json) =>
      _$LinkWhatsAppFromJson(json);

  final String commandId;
  final bool replace;
  final int riskVersion;

  Map<String, Object?> toJson() => _$LinkWhatsAppToJson(this);
}
