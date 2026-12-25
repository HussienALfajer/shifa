// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_release_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetReleaseRequest _$SetReleaseRequestFromJson(Map<String, dynamic> json) =>
    SetReleaseRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      shown: json['shown'] as bool,
    );

Map<String, dynamic> _$SetReleaseRequestToJson(SetReleaseRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'shown': instance.shown,
    };
