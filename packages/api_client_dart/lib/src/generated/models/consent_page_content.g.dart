// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_page_content.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentPageContent _$ConsentPageContentFromJson(Map<String, dynamic> json) =>
    ConsentPageContent(
      dentistName: json['dentistName'] as String,
      items: (json['items'] as List<dynamic>)
          .map((e) => ConsentTreatment.fromJson(e as Map<String, dynamic>))
          .toList(),
      line: json['line'] as String?,
      minor: json['minor'] as bool,
      patientName: json['patientName'] as String,
      text: ConsentWords.fromJson(json['text'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ConsentPageContentToJson(ConsentPageContent instance) =>
    <String, dynamic>{
      'dentistName': instance.dentistName,
      'items': instance.items,
      'line': instance.line,
      'minor': instance.minor,
      'patientName': instance.patientName,
      'text': instance.text,
    };
