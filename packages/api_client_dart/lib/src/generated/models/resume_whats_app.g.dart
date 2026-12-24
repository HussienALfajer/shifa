// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'resume_whats_app.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ResumeWhatsApp _$ResumeWhatsAppFromJson(Map<String, dynamic> json) =>
    ResumeWhatsApp(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$ResumeWhatsAppToJson(ResumeWhatsApp instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
