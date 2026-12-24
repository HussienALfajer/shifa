// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'seen_allergies.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SeenAllergies _$SeenAllergiesFromJson(Map<String, dynamic> json) =>
    SeenAllergies(
      allergies: (json['allergies'] as List<dynamic>)
          .map((e) => SeenAllergy.fromJson(e as Map<String, dynamic>))
          .toList(),
      state: $enumDecode(_$AllergyRecordStateEnumMap, json['state']),
    );

Map<String, dynamic> _$SeenAllergiesToJson(SeenAllergies instance) =>
    <String, dynamic>{'allergies': instance.allergies, 'state': instance.state};

const _$AllergyRecordStateEnumMap = {
  AllergyRecordState.recorded: 'recorded',
  AllergyRecordState.noneKnown: 'none_known',
  AllergyRecordState.notRecorded: 'not_recorded',
};
