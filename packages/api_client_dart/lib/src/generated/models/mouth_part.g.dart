// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthPart _$MouthPartFromJson(Map<String, dynamic> json) => MouthPart(
  dentition: $enumDecode(_$DentitionEnumMap, json['dentition']),
  dentitionBy: $enumDecode(_$DentitionByEnumMap, json['dentitionBy']),
  dentitions: (json['dentitions'] as List<dynamic>)
      .map((e) => MouthDentition.fromJson(e as Map<String, dynamic>))
      .toList(),
  diagnoses: (json['diagnoses'] as List<dynamic>)
      .map((e) => ToothDiagnosis.fromJson(e as Map<String, dynamic>))
      .toList(),
  merges: (json['merges'] as List<dynamic>)
      .map((e) => MouthMerge.fromJson(e as Map<String, dynamic>))
      .toList(),
  milkTeeth: (json['milkTeeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
  notes: (json['notes'] as List<dynamic>)
      .map((e) => ToothNote.fromJson(e as Map<String, dynamic>))
      .toList(),
  records: (json['records'] as List<dynamic>)
      .map((e) => ToothRecord.fromJson(e as Map<String, dynamic>))
      .toList(),
  settle: (json['settle'] as List<dynamic>)
      .map((e) => ToothQuestion.fromJson(e as Map<String, dynamic>))
      .toList(),
  settlements: (json['settlements'] as List<dynamic>)
      .map((e) => MouthSettlement.fromJson(e as Map<String, dynamic>))
      .toList(),
  versions: (json['versions'] as List<dynamic>)
      .map((e) => ToothVersion.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$MouthPartToJson(MouthPart instance) => <String, dynamic>{
  'dentition': instance.dentition,
  'dentitionBy': instance.dentitionBy,
  'dentitions': instance.dentitions,
  'diagnoses': instance.diagnoses,
  'merges': instance.merges,
  'milkTeeth': instance.milkTeeth,
  'notes': instance.notes,
  'records': instance.records,
  'settle': instance.settle,
  'settlements': instance.settlements,
  'versions': instance.versions,
};

const _$DentitionEnumMap = {
  Dentition.primary: 'primary',
  Dentition.mixed: 'mixed',
  Dentition.permanent: 'permanent',
};

const _$DentitionByEnumMap = {
  DentitionBy.age: 'age',
  DentitionBy.dentist: 'dentist',
};
