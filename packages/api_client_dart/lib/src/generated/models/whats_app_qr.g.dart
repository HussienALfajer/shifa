// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'whats_app_qr.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WhatsAppQr _$WhatsAppQrFromJson(Map<String, dynamic> json) => WhatsAppQr(
  renewsAt: json['renewsAt'] == null
      ? null
      : DateTime.parse(json['renewsAt'] as String),
  value: json['value'] as String?,
);

Map<String, dynamic> _$WhatsAppQrToJson(WhatsAppQr instance) =>
    <String, dynamic>{
      'renewsAt': instance.renewsAt?.toIso8601String(),
      'value': instance.value,
    };
