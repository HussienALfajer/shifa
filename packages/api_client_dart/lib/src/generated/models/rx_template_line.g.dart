// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rx_template_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RxTemplateLine _$RxTemplateLineFromJson(Map<String, dynamic> json) =>
    RxTemplateLine(
      dose: Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: Drug.fromJson(json['drug'] as Map<String, dynamic>),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$RxTemplateLineToJson(RxTemplateLine instance) =>
    <String, dynamic>{
      'dose': instance.dose,
      'drug': instance.drug,
      'note': instance.note,
    };
