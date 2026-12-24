// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_bring_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetBringRequest _$SetBringRequestFromJson(Map<String, dynamic> json) =>
    SetBringRequest(
      bring: json['bring'] as String?,
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$SetBringRequestToJson(SetBringRequest instance) =>
    <String, dynamic>{
      'bring': instance.bring,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
