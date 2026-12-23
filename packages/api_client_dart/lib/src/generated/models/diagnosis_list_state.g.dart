// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'diagnosis_list_state.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DiagnosisListState _$DiagnosisListStateFromJson(Map<String, dynamic> json) =>
    DiagnosisListState(
      reviewedByName: json['reviewedByName'] as String?,
      reviewedOn: json['reviewedOn'] == null
          ? null
          : DateTime.parse(json['reviewedOn'] as String),
      state: $enumDecode(_$DiagnosisListVisibilityEnumMap, json['state']),
      version: json['version'] as String?,
    );

Map<String, dynamic> _$DiagnosisListStateToJson(DiagnosisListState instance) =>
    <String, dynamic>{
      'reviewedByName': instance.reviewedByName,
      'reviewedOn': instance.reviewedOn?.toIso8601String(),
      'state': instance.state,
      'version': instance.version,
    };

const _$DiagnosisListVisibilityEnumMap = {
  DiagnosisListVisibility.live: 'live',
  DiagnosisListVisibility.hidden: 'hidden',
};
