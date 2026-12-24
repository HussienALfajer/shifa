// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'voice_pack_head.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoicePackHead _$VoicePackHeadFromJson(Map<String, dynamic> json) =>
    VoicePackHead(
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$VoicePackActionEnumMap, e))
          .toList(),
      bytes: (json['bytes'] as num).toInt(),
      checks: (json['checks'] as List<dynamic>)
          .map((e) => VoicePackCheck.fromJson(e as Map<String, dynamic>))
          .toList(),
      clipCount: (json['clipCount'] as num).toInt(),
      id: json['id'] as String,
      progress: (json['progress'] as List<dynamic>)
          .map((e) => VoicePackProgress.fromJson(e as Map<String, dynamic>))
          .toList(),
      publishedAt: json['publishedAt'] == null
          ? null
          : DateTime.parse(json['publishedAt'] as String),
      screens: (json['screens'] as num).toInt(),
      state: $enumDecode(_$VoicePackStateEnumMap, json['state']),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      uploadedAt: DateTime.parse(json['uploadedAt'] as String),
      uploadedBy: json['uploadedBy'] as String,
      version: json['version'] as String,
    );

Map<String, dynamic> _$VoicePackHeadToJson(VoicePackHead instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'bytes': instance.bytes,
      'checks': instance.checks,
      'clipCount': instance.clipCount,
      'id': instance.id,
      'progress': instance.progress,
      'publishedAt': instance.publishedAt?.toIso8601String(),
      'screens': instance.screens,
      'state': instance.state,
      'updatedAt': instance.updatedAt.toIso8601String(),
      'uploadedAt': instance.uploadedAt.toIso8601String(),
      'uploadedBy': instance.uploadedBy,
      'version': instance.version,
    };

const _$VoicePackActionEnumMap = {
  VoicePackAction.review: 'review',
  VoicePackAction.publish: 'publish',
  VoicePackAction.restore: 'restore',
};

const _$VoicePackStateEnumMap = {
  VoicePackState.checking: 'checking',
  VoicePackState.failed: 'failed',
  VoicePackState.inReview: 'in_review',
  VoicePackState.ready: 'ready',
  VoicePackState.published: 'published',
  VoicePackState.superseded: 'superseded',
};
