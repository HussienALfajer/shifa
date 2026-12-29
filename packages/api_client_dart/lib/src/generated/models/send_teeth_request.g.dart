// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_teeth_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendTeethRequest _$SendTeethRequestFromJson(Map<String, dynamic> json) =>
    SendTeethRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      versions: (json['versions'] as List<dynamic>)
          .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$SendTeethRequestToJson(SendTeethRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'versions': instance.versions,
    };
