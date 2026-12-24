// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_preview_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundlePreviewLine _$BundlePreviewLineFromJson(Map<String, dynamic> json) =>
    BundlePreviewLine(
      already: json['already'] as bool,
      dose: json['dose'] == null
          ? null
          : Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: json['drug'] == null
          ? null
          : Drug.fromJson(json['drug'] as Map<String, dynamic>),
      freeText: json['freeText'] == null
          ? null
          : RxFreeText.fromJson(json['freeText'] as Map<String, dynamic>),
      id: json['id'] as String,
      instruction: json['instruction'] as String,
      note: json['note'] as String?,
      quantity: json['quantity'] == null
          ? null
          : RxQuantity.fromJson(json['quantity'] as Map<String, dynamic>),
      safety: LineSafety.fromJson(json['safety'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$BundlePreviewLineToJson(BundlePreviewLine instance) =>
    <String, dynamic>{
      'already': instance.already,
      'dose': instance.dose,
      'drug': instance.drug,
      'freeText': instance.freeText,
      'id': instance.id,
      'instruction': instance.instruction,
      'note': instance.note,
      'quantity': instance.quantity,
      'safety': instance.safety,
    };
