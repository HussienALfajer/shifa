// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'existing_drug.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExistingDrug _$ExistingDrugFromJson(Map<String, dynamic> json) => ExistingDrug(
  id: json['id'] as String,
  state: $enumDecode(_$ClinicDrugStateEnumMap, json['state']),
);

Map<String, dynamic> _$ExistingDrugToJson(ExistingDrug instance) =>
    <String, dynamic>{'id': instance.id, 'state': instance.state};

const _$ClinicDrugStateEnumMap = {
  ClinicDrugState.active: 'active',
  ClinicDrugState.archived: 'archived',
};
