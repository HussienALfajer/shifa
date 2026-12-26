// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_link.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppLink _$AppLinkFromJson(Map<String, dynamic> json) => AppLink(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$AppLinkActEnumMap, e))
      .toList(),
  consent: json['consent'] == null
      ? null
      : AppLinkConsent.fromJson(json['consent'] as Map<String, dynamic>),
  file: $enumDecode(_$ChartFileEnumMap, json['file']),
  holderName: json['holderName'] as String?,
  id: json['id'] as String,
  linkedBy: AppLinkedBy.fromJson(json['linkedBy'] as Map<String, dynamic>),
  otherPhone: json['otherPhone'] as bool,
  phoneChangedAt: json['phoneChangedAt'] == null
      ? null
      : DateTime.parse(json['phoneChangedAt'] as String),
  phoneTail: json['phoneTail'] as String?,
  relation: $enumDecode(_$PersonRelationEnumMap, json['relation']),
  since: DateTime.parse(json['since'] as String),
  version: (json['version'] as num).toInt(),
  why: $enumDecodeNullable(_$ChartFileWhyEnumMap, json['why']),
);

Map<String, dynamic> _$AppLinkToJson(AppLink instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'consent': instance.consent,
  'file': instance.file,
  'holderName': instance.holderName,
  'id': instance.id,
  'linkedBy': instance.linkedBy,
  'otherPhone': instance.otherPhone,
  'phoneChangedAt': instance.phoneChangedAt?.toIso8601String(),
  'phoneTail': instance.phoneTail,
  'relation': instance.relation,
  'since': instance.since.toIso8601String(),
  'version': instance.version,
  'why': instance.why,
};

const _$AppLinkActEnumMap = {
  AppLinkAct.recordConsent: 'record_consent',
  AppLinkAct.stopFile: 'stop_file',
  AppLinkAct.end: 'end',
};

const _$ChartFileEnumMap = {
  ChartFile.open: 'open',
  ChartFile.needsConsent: 'needs_consent',
  ChartFile.closed: 'closed',
};

const _$PersonRelationEnumMap = {
  PersonRelation.self: 'self',
  PersonRelation.child: 'child',
  PersonRelation.parent: 'parent',
  PersonRelation.spouse: 'spouse',
  PersonRelation.sibling: 'sibling',
  PersonRelation.other: 'other',
};

const _$ChartFileWhyEnumMap = {
  ChartFileWhy.holder: 'holder',
  ChartFileWhy.child: 'child',
  ChartFileWhy.consent: 'consent',
};
