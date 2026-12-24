// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'whats_app_qr.g.dart';

@JsonSerializable()
class WhatsAppQr {
  const WhatsAppQr({required this.renewsAt, required this.value});

  factory WhatsAppQr.fromJson(Map<String, Object?> json) =>
      _$WhatsAppQrFromJson(json);

  @JsonKey(includeIfNull: true)
  final DateTime? renewsAt;
  @JsonKey(includeIfNull: true)
  final String? value;

  Map<String, Object?> toJson() => _$WhatsAppQrToJson(this);
}
