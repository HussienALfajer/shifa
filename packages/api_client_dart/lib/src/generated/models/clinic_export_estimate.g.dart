// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_export_estimate.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicExportEstimate _$ClinicExportEstimateFromJson(
  Map<String, dynamic> json,
) => ClinicExportEstimate(
  withFiles: ClinicExportSize.fromJson(
    json['withFiles'] as Map<String, dynamic>,
  ),
  withoutFiles: ClinicExportSize.fromJson(
    json['withoutFiles'] as Map<String, dynamic>,
  ),
);

Map<String, dynamic> _$ClinicExportEstimateToJson(
  ClinicExportEstimate instance,
) => <String, dynamic>{
  'withFiles': instance.withFiles,
  'withoutFiles': instance.withoutFiles,
};
