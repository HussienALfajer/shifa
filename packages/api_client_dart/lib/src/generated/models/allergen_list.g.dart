// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'allergen_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AllergenList _$AllergenListFromJson(Map<String, dynamic> json) => AllergenList(
  items: (json['items'] as List<dynamic>)
      .map((e) => Allergen.fromJson(e as Map<String, dynamic>))
      .toList(),
  state: $enumDecode(_$DiagnosisListVisibilityEnumMap, json['state']),
);

Map<String, dynamic> _$AllergenListToJson(AllergenList instance) =>
    <String, dynamic>{'items': instance.items, 'state': instance.state};

const _$DiagnosisListVisibilityEnumMap = {
  DiagnosisListVisibility.live: 'live',
  DiagnosisListVisibility.hidden: 'hidden',
};
