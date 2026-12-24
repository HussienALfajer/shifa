// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_prefill.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportPrefill _$ReportPrefillFromJson(Map<String, dynamic> json) =>
    ReportPrefill(
      allergies: (json['allergies'] as List<dynamic>)
          .map((e) => ReportPrefillAllergy.fromJson(e as Map<String, dynamic>))
          .toList(),
      allergiesText: json['allergiesText'] as String,
      allergyState: $enumDecode(
        _$AllergyRecordStateEnumMap,
        json['allergyState'],
      ),
      diagnoses: (json['diagnoses'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      diagnosesText: json['diagnosesText'] as String,
      medications: (json['medications'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      medicationsText: json['medicationsText'] as String,
      sections: (json['sections'] as List<dynamic>)
          .map((e) => ReportPrefillSection.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ReportPrefillToJson(ReportPrefill instance) =>
    <String, dynamic>{
      'allergies': instance.allergies,
      'allergiesText': instance.allergiesText,
      'allergyState': instance.allergyState,
      'diagnoses': instance.diagnoses,
      'diagnosesText': instance.diagnosesText,
      'medications': instance.medications,
      'medicationsText': instance.medicationsText,
      'sections': instance.sections,
    };

const _$AllergyRecordStateEnumMap = {
  AllergyRecordState.recorded: 'recorded',
  AllergyRecordState.noneKnown: 'none_known',
  AllergyRecordState.notRecorded: 'not_recorded',
};
