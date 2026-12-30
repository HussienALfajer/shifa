// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_version.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListVersion _$ClinicalListVersionFromJson(Map<String, dynamic> json) =>
    ClinicalListVersion(
      codeSystem: json['codeSystem'] as String?,
      count: (json['count'] as num).toInt(),
      enabled: json['enabled'] == null
          ? null
          : ClinicalListEnabling.fromJson(
              json['enabled'] as Map<String, dynamic>,
            ),
      review: json['review'] == null
          ? null
          : ClinicalListReview.fromJson(json['review'] as Map<String, dynamic>),
      reviews: (json['reviews'] as List<dynamic>)
          .map((e) => ClinicalListReview.fromJson(e as Map<String, dynamic>))
          .toList(),
      source: $enumDecode(_$ClinicalListSourceEnumMap, json['source']),
      state: $enumDecode(_$ClinicalListVersionStateEnumMap, json['state']),
      version: json['version'] as String,
    );

Map<String, dynamic> _$ClinicalListVersionToJson(
  ClinicalListVersion instance,
) => <String, dynamic>{
  'codeSystem': instance.codeSystem,
  'count': instance.count,
  'enabled': instance.enabled,
  'review': instance.review,
  'reviews': instance.reviews,
  'source': instance.source,
  'state': instance.state,
  'version': instance.version,
};

const _$ClinicalListSourceEnumMap = {
  ClinicalListSource.shifaNames: 'shifa_names',
  ClinicalListSource.commonReferences: 'common_references',
};

const _$ClinicalListVersionStateEnumMap = {
  ClinicalListVersionState.pendingReview: 'pending_review',
  ClinicalListVersionState.reviewed: 'reviewed',
  ClinicalListVersionState.live: 'live',
  ClinicalListVersionState.previous: 'previous',
};
