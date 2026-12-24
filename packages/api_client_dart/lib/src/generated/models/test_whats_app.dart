// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'test_whats_app.g.dart';

@JsonSerializable()
class TestWhatsApp {
  const TestWhatsApp({required this.commandId});

  factory TestWhatsApp.fromJson(Map<String, Object?> json) =>
      _$TestWhatsAppFromJson(json);

  final String commandId;

  Map<String, Object?> toJson() => _$TestWhatsAppToJson(this);
}
