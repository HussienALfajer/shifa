// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_print_settings_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SavePrintSettingsRequest _$SavePrintSettingsRequestFromJson(
  Map<String, dynamic> json,
) => SavePrintSettingsRequest(
  branches: (json['branches'] as List<dynamic>)
      .map((e) => SaveBranchPrint.fromJson(e as Map<String, dynamic>))
      .toList(),
  branding: SaveBranding.fromJson(json['branding'] as Map<String, dynamic>),
  expectVersion: (json['expectVersion'] as num).toInt(),
  layouts: PrintLayouts.fromJson(json['layouts'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SavePrintSettingsRequestToJson(
  SavePrintSettingsRequest instance,
) => <String, dynamic>{
  'branches': instance.branches,
  'branding': instance.branding,
  'expectVersion': instance.expectVersion,
  'layouts': instance.layouts,
};
