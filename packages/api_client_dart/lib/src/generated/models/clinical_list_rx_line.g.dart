// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_rx_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListRxLine _$ClinicalListRxLineFromJson(Map<String, dynamic> json) =>
    ClinicalListRxLine(
      dose: Dose.fromJson(json['dose'] as Map<String, dynamic>),
      drugId: json['drugId'] as String,
      drugName: json['drugName'] as String,
      form: $enumDecode(_$DrugFormEnumMap, json['form']),
      note: json['note'] as String?,
    );

Map<String, dynamic> _$ClinicalListRxLineToJson(ClinicalListRxLine instance) =>
    <String, dynamic>{
      'dose': instance.dose,
      'drugId': instance.drugId,
      'drugName': instance.drugName,
      'form': instance.form,
      'note': instance.note,
    };

const _$DrugFormEnumMap = {
  DrugForm.tablet: 'tablet',
  DrugForm.chewable: 'chewable',
  DrugForm.effervescent: 'effervescent',
  DrugForm.capsule: 'capsule',
  DrugForm.syrup: 'syrup',
  DrugForm.suspension: 'suspension',
  DrugForm.oralDrops: 'oral_drops',
  DrugForm.sachet: 'sachet',
  DrugForm.lozenge: 'lozenge',
  DrugForm.mouthwash: 'mouthwash',
  DrugForm.oralGel: 'oral_gel',
  DrugForm.sublingual: 'sublingual',
  DrugForm.cream: 'cream',
  DrugForm.ointment: 'ointment',
  DrugForm.gel: 'gel',
  DrugForm.lotion: 'lotion',
  DrugForm.solution: 'solution',
  DrugForm.shampoo: 'shampoo',
  DrugForm.powder: 'powder',
  DrugForm.patch: 'patch',
  DrugForm.eyeDrops: 'eye_drops',
  DrugForm.eyeOintment: 'eye_ointment',
  DrugForm.earDrops: 'ear_drops',
  DrugForm.nasalDrops: 'nasal_drops',
  DrugForm.nasalSpray: 'nasal_spray',
  DrugForm.inhaler: 'inhaler',
  DrugForm.nebuliser: 'nebuliser',
  DrugForm.suppository: 'suppository',
  DrugForm.enema: 'enema',
  DrugForm.vaginalTablet: 'vaginal_tablet',
  DrugForm.vaginalCream: 'vaginal_cream',
  DrugForm.injection: 'injection',
  DrugForm.other: 'other',
};
