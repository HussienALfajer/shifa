// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_app_file.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopAppFile _$StopAppFileFromJson(Map<String, dynamic> json) => StopAppFile(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
);

Map<String, dynamic> _$StopAppFileToJson(StopAppFile instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
