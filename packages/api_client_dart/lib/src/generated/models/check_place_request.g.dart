// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'check_place_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CheckPlaceRequest _$CheckPlaceRequestFromJson(Map<String, dynamic> json) =>
    CheckPlaceRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      ok: json['ok'] as bool,
      note: json['note'] as String?,
    );

Map<String, dynamic> _$CheckPlaceRequestToJson(CheckPlaceRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'note': ?instance.note,
      'ok': instance.ok,
    };
