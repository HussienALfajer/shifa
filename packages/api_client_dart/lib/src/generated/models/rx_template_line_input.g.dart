// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'rx_template_line_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RxTemplateLineInput _$RxTemplateLineInputFromJson(Map<String, dynamic> json) =>
    RxTemplateLineInput(
      dose: json['dose'] == null
          ? null
          : Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: json['drug'] == null
          ? null
          : DrugRef.fromJson(json['drug'] as Map<String, dynamic>),
      freeText: json['freeText'] == null
          ? null
          : RxFreeTextInput.fromJson(json['freeText'] as Map<String, dynamic>),
      note: json['note'] as String?,
      quantity: json['quantity'] == null
          ? null
          : RxQuantityInput.fromJson(json['quantity'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$RxTemplateLineInputToJson(
  RxTemplateLineInput instance,
) => <String, dynamic>{
  'dose': instance.dose,
  'drug': instance.drug,
  'freeText': instance.freeText,
  'note': instance.note,
  'quantity': instance.quantity,
};
