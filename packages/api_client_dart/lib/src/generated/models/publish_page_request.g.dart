// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'publish_page_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublishPageRequest _$PublishPageRequestFromJson(Map<String, dynamic> json) =>
    PublishPageRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      address: json['address'] as TypedAddress?,
    );

Map<String, dynamic> _$PublishPageRequestToJson(PublishPageRequest instance) =>
    <String, dynamic>{
      'address': ?instance.address,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
    };
