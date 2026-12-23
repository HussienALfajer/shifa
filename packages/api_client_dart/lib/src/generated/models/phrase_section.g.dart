// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phrase_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhraseSection _$PhraseSectionFromJson(Map<String, dynamic> json) =>
    PhraseSection(
      count: (json['count'] as num).toInt(),
      limit: (json['limit'] as num).toInt(),
      linkId: json['linkId'] as String,
      mine: (json['mine'] as List<dynamic>)
          .map((e) => DoctorPhrase.fromJson(e as Map<String, dynamic>))
          .toList(),
      platform: (json['platform'] as List<dynamic>)
          .map((e) => PlatformPhrase.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PhraseSectionToJson(PhraseSection instance) =>
    <String, dynamic>{
      'count': instance.count,
      'limit': instance.limit,
      'linkId': instance.linkId,
      'mine': instance.mine,
      'platform': instance.platform,
    };
