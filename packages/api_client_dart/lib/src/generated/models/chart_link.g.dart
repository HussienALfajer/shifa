// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'chart_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChartLink _$ChartLinkFromJson(Map<String, dynamic> json) => ChartLink(
  clinic: LinkedClinic.fromJson(json['clinic'] as Map<String, dynamic>),
  consentAt: json['consentAt'] == null
      ? null
      : DateTime.parse(json['consentAt'] as String),
  file: $enumDecode(_$ChartFileEnumMap, json['file']),
  id: json['id'] as String,
  since: DateTime.parse(json['since'] as String),
  why: $enumDecodeNullable(_$ChartFileWhyEnumMap, json['why']),
);

Map<String, dynamic> _$ChartLinkToJson(ChartLink instance) => <String, dynamic>{
  'clinic': instance.clinic,
  'consentAt': instance.consentAt?.toIso8601String(),
  'file': instance.file,
  'id': instance.id,
  'since': instance.since.toIso8601String(),
  'why': instance.why,
};

const _$ChartFileEnumMap = {
  ChartFile.open: 'open',
  ChartFile.needsConsent: 'needs_consent',
  ChartFile.closed: 'closed',
};

const _$ChartFileWhyEnumMap = {
  ChartFileWhy.holder: 'holder',
  ChartFileWhy.child: 'child',
  ChartFileWhy.consent: 'consent',
};
