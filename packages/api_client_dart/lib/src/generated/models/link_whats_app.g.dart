// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'link_whats_app.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LinkWhatsApp _$LinkWhatsAppFromJson(Map<String, dynamic> json) => LinkWhatsApp(
  commandId: json['commandId'] as String,
  replace: json['replace'] as bool,
  riskVersion: (json['riskVersion'] as num).toInt(),
);

Map<String, dynamic> _$LinkWhatsAppToJson(LinkWhatsApp instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'replace': instance.replace,
      'riskVersion': instance.riskVersion,
    };
