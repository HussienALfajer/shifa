// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_page.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportPage _$ClinicExportPageFromJson(Map<String, dynamic> json) =>
    ClinicExportPage(
      contents: ClinicExportContents.fromJson(
        json['contents'] as Map<String, dynamic>,
      ),
      current: json['current'] == null
          ? null
          : ExportJob.fromJson(json['current'] as Map<String, dynamic>),
      estimate: ClinicExportEstimate.fromJson(
        json['estimate'] as Map<String, dynamic>,
      ),
      log: (json['log'] as List<dynamic>)
          .map((e) => ExportJob.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextAllowedAt: json['nextAllowedAt'] == null
          ? null
          : DateTime.parse(json['nextAllowedAt'] as String),
    );

Map<String, dynamic> _$ClinicExportPageToJson(ClinicExportPage instance) =>
    <String, dynamic>{
      'contents': instance.contents,
      'current': instance.current,
      'estimate': instance.estimate,
      'log': instance.log,
      'nextAllowedAt': instance.nextAllowedAt?.toIso8601String(),
    };
