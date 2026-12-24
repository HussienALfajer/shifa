// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bundle_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BundleLine _$BundleLineFromJson(Map<String, dynamic> json) => BundleLine(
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
);

Map<String, dynamic> _$BundleLineToJson(BundleLine instance) =>
    <String, dynamic>{
      'dose': instance.dose,
      'drug': instance.drug,
      'freeText': instance.freeText,
      'id': instance.id,
      'instruction': instance.instruction,
      'note': instance.note,
      'quantity': instance.quantity,
    };
