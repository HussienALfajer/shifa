// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportPart _$ClinicExportPartFromJson(Map<String, dynamic> json) =>
    ClinicExportPart(
      bytes: (json['bytes'] as num).toInt(),
      downloadedAt: json['downloadedAt'] == null
          ? null
          : DateTime.parse(json['downloadedAt'] as String),
      n: (json['n'] as num).toInt(),
      name: json['name'] as String,
      sha256: json['sha256'] as String,
    );

Map<String, dynamic> _$ClinicExportPartToJson(ClinicExportPart instance) =>
    <String, dynamic>{
      'bytes': instance.bytes,
      'downloadedAt': instance.downloadedAt?.toIso8601String(),
      'n': instance.n,
      'name': instance.name,
      'sha256': instance.sha256,
    };
