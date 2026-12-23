// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'print_settings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrintSettings _$PrintSettingsFromJson(Map<String, dynamic> json) =>
    PrintSettings(
      branches: (json['branches'] as List<dynamic>)
          .map((e) => BranchPrint.fromJson(e as Map<String, dynamic>))
          .toList(),
      branding: Branding.fromJson(json['branding'] as Map<String, dynamic>),
      layouts: PrintLayouts.fromJson(json['layouts'] as Map<String, dynamic>),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$PrintSettingsToJson(PrintSettings instance) =>
    <String, dynamic>{
      'branches': instance.branches,
      'branding': instance.branding,
      'layouts': instance.layouts,
      'version': instance.version,
    };
