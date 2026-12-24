// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'privacy_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrivacySection _$PrivacySectionFromJson(Map<String, dynamic> json) =>
    PrivacySection(
      paragraphs: (json['paragraphs'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      title: json['title'] as String,
    );

Map<String, dynamic> _$PrivacySectionToJson(PrivacySection instance) =>
    <String, dynamic>{
      'paragraphs': instance.paragraphs,
      'title': instance.title,
    };
