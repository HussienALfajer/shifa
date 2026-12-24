// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'restore_message_wordings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RestoreMessageWordings _$RestoreMessageWordingsFromJson(
  Map<String, dynamic> json,
) => RestoreMessageWordings(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
);

Map<String, dynamic> _$RestoreMessageWordingsToJson(
  RestoreMessageWordings instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
};
