// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_page_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopPageRequest _$StopPageRequestFromJson(Map<String, dynamic> json) =>
    StopPageRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$StopPageRequestToJson(StopPageRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
