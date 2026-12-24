// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rx_line_content.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RxLineContent _$RxLineContentFromJson(Map<String, dynamic> json) =>
    RxLineContent(
      dose: json['dose'] == null
          ? null
          : Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: json['drug'] == null
          ? null
          : Drug.fromJson(json['drug'] as Map<String, dynamic>),
      freeText: json['freeText'] == null
          ? null
          : RxFreeText.fromJson(json['freeText'] as Map<String, dynamic>),
      instruction: json['instruction'] as String,
      note: json['note'] as String?,
      quantity: json['quantity'] == null
          ? null
          : RxQuantity.fromJson(json['quantity'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$RxLineContentToJson(RxLineContent instance) =>
    <String, dynamic>{
      'dose': instance.dose,
      'drug': instance.drug,
      'freeText': instance.freeText,
      'instruction': instance.instruction,
      'note': instance.note,
      'quantity': instance.quantity,
    };
