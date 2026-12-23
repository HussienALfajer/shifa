// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_drug_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicDrugCounts _$ClinicDrugCountsFromJson(Map<String, dynamic> json) =>
    ClinicDrugCounts(
      active: (json['active'] as num).toInt(),
      archived: (json['archived'] as num).toInt(),
    );

Map<String, dynamic> _$ClinicDrugCountsToJson(ClinicDrugCounts instance) =>
    <String, dynamic>{'active': instance.active, 'archived': instance.archived};
