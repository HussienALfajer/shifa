// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_bundle_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddBundleRequest _$AddBundleRequestFromJson(Map<String, dynamic> json) =>
    AddBundleRequest(
      commandId: json['commandId'] as String,
      name: json['name'] as String,
      shared: json['shared'] as bool,
      fromVisitId: json['fromVisitId'] as String?,
      parts: json['parts'] == null
          ? null
          : BundlePartsInput.fromJson(json['parts'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AddBundleRequestToJson(AddBundleRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'fromVisitId': ?instance.fromVisitId,
      'name': instance.name,
      'parts': ?instance.parts,
      'shared': instance.shared,
    };
