// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'apply_bundle_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApplyBundleRequest _$ApplyBundleRequestFromJson(Map<String, dynamic> json) =>
    ApplyBundleRequest(
      bundleId: json['bundleId'] as String,
      bundleVersion: (json['bundleVersion'] as num).toInt(),
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      parts: json['parts'] as List<dynamic>,
    );

Map<String, dynamic> _$ApplyBundleRequestToJson(ApplyBundleRequest instance) =>
    <String, dynamic>{
      'bundleId': instance.bundleId,
      'bundleVersion': instance.bundleVersion,
      'commandId': instance.commandId,
      'expectVersion': instance.expectVersion,
      'parts': instance.parts,
    };
