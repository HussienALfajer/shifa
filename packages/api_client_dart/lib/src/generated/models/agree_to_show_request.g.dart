// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'agree_to_show_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AgreeToShowRequest _$AgreeToShowRequestFromJson(Map<String, dynamic> json) =>
    AgreeToShowRequest(
      agreed: json['agreed'] as bool,
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$AgreeToShowRequestToJson(AgreeToShowRequest instance) =>
    <String, dynamic>{
      'agreed': instance.agreed,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
