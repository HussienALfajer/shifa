// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_write_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentWriteRequest _$ConsentWriteRequestFromJson(Map<String, dynamic> json) =>
    ConsentWriteRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$ConsentWriteRequestToJson(
  ConsentWriteRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
};
