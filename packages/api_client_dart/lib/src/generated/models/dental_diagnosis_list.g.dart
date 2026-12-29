// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dental_diagnosis_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentalDiagnosisList _$DentalDiagnosisListFromJson(Map<String, dynamic> json) =>
    DentalDiagnosisList(
      items: (json['items'] as List<dynamic>)
          .map((e) => DentalDiagnosisItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      version: json['version'] as String,
    );

Map<String, dynamic> _$DentalDiagnosisListToJson(
  DentalDiagnosisList instance,
) => <String, dynamic>{'items': instance.items, 'version': instance.version};
