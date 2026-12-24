// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_contents.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportContents _$ClinicExportContentsFromJson(
  Map<String, dynamic> json,
) => ClinicExportContents(
  clinical: json['clinical'] as bool,
  hasFiles: json['hasFiles'] as bool,
);

Map<String, dynamic> _$ClinicExportContentsToJson(
  ClinicExportContents instance,
) => <String, dynamic>{
  'clinical': instance.clinical,
  'hasFiles': instance.hasFiles,
};
