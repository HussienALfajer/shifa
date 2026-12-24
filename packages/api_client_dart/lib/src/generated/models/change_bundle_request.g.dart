// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_bundle_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeBundleRequest _$ChangeBundleRequestFromJson(Map<String, dynamic> json) =>
    ChangeBundleRequest(
      expectVersion: (json['expectVersion'] as num).toInt(),
      name: json['name'] as String,
      parts: BundlePartsInput.fromJson(json['parts'] as Map<String, dynamic>),
      shared: json['shared'] as bool,
    );

Map<String, dynamic> _$ChangeBundleRequestToJson(
  ChangeBundleRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'name': instance.name,
  'parts': instance.parts,
  'shared': instance.shared,
};
