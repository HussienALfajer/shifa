// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'privacy_text.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrivacyText _$PrivacyTextFromJson(Map<String, dynamic> json) => PrivacyText(
  changes: (json['changes'] as List<dynamic>).map((e) => e as String).toList(),
  date: json['date'] as PublicDay,
  sections: (json['sections'] as List<dynamic>)
      .map((e) => PrivacySection.fromJson(e as Map<String, dynamic>))
      .toList(),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$PrivacyTextToJson(PrivacyText instance) =>
    <String, dynamic>{
      'changes': instance.changes,
      'date': instance.date,
      'sections': instance.sections,
      'version': instance.version,
    };
