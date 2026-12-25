// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'record_app_consent.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordAppConsent _$RecordAppConsentFromJson(Map<String, dynamic> json) =>
    RecordAppConsent(
      agreed: json['agreed'] as bool,
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      present: json['present'] as bool,
    );

Map<String, dynamic> _$RecordAppConsentToJson(RecordAppConsent instance) =>
    <String, dynamic>{
      'agreed': instance.agreed,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'present': instance.present,
    };
