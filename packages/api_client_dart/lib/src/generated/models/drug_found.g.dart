// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug_found.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DrugFound _$DrugFoundFromJson(Map<String, dynamic> json) => DrugFound(
  drug: Drug.fromJson(json['drug'] as Map<String, dynamic>),
  favourite: json['favourite'] as bool,
);

Map<String, dynamic> _$DrugFoundToJson(DrugFound instance) => <String, dynamic>{
  'drug': instance.drug,
  'favourite': instance.favourite,
};
