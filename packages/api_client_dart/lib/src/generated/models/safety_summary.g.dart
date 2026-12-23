// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'safety_summary.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SafetySummary _$SafetySummaryFromJson(Map<String, dynamic> json) =>
    SafetySummary(
      agentsUnknown: (json['agentsUnknown'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      allergyState: $enumDecode(
        _$AllergyRecordStateEnumMap,
        json['allergyState'],
      ),
      compared: (json['compared'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      namesOnly: json['namesOnly'] as bool,
      unchecked: (json['unchecked'] as List<dynamic>)
          .map((e) => UncheckedLine.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$SafetySummaryToJson(SafetySummary instance) =>
    <String, dynamic>{
      'agentsUnknown': instance.agentsUnknown,
      'allergyState': instance.allergyState,
      'compared': instance.compared,
      'namesOnly': instance.namesOnly,
      'unchecked': instance.unchecked,
    };

const _$AllergyRecordStateEnumMap = {
  AllergyRecordState.recorded: 'recorded',
  AllergyRecordState.noneKnown: 'none_known',
  AllergyRecordState.notRecorded: 'not_recorded',
};
