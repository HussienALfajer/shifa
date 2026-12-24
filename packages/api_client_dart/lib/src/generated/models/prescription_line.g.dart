// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'prescription_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrescriptionLine _$PrescriptionLineFromJson(Map<String, dynamic> json) =>
    PrescriptionLine(
      dose: json['dose'] == null
          ? null
          : Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drug: json['drug'] == null
          ? null
          : Drug.fromJson(json['drug'] as Map<String, dynamic>),
      duplicate: json['duplicate'] as bool,
      freeText: json['freeText'] == null
          ? null
          : RxFreeText.fromJson(json['freeText'] as Map<String, dynamic>),
      id: json['id'] as String,
      instruction: json['instruction'] as String,
      note: json['note'] as String?,
      position: (json['position'] as num).toInt(),
      quantity: json['quantity'] == null
          ? null
          : RxQuantity.fromJson(json['quantity'] as Map<String, dynamic>),
      safety: LineSafety.fromJson(json['safety'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PrescriptionLineToJson(PrescriptionLine instance) =>
    <String, dynamic>{
      'dose': instance.dose,
      'drug': instance.drug,
      'duplicate': instance.duplicate,
      'freeText': instance.freeText,
      'id': instance.id,
      'instruction': instance.instruction,
      'note': instance.note,
      'position': instance.position,
      'quantity': instance.quantity,
      'safety': instance.safety,
    };
