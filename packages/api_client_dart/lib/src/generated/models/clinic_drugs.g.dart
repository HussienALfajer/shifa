// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_drugs.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicDrugs _$ClinicDrugsFromJson(Map<String, dynamic> json) => ClinicDrugs(
  counts: ClinicDrugCounts.fromJson(json['counts'] as Map<String, dynamic>),
  items: (json['items'] as List<dynamic>)
      .map((e) => ClinicDrug.fromJson(e as Map<String, dynamic>))
      .toList(),
  next: json['next'] as String?,
);

Map<String, dynamic> _$ClinicDrugsToJson(ClinicDrugs instance) =>
    <String, dynamic>{
      'counts': instance.counts,
      'items': instance.items,
      'next': instance.next,
    };
