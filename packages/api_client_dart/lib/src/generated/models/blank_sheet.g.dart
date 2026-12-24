// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'blank_sheet.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BlankSheet _$BlankSheetFromJson(Map<String, dynamic> json) => BlankSheet(
  clinic: FrozenClinic.fromJson(json['clinic'] as Map<String, dynamic>),
  doctor: FrozenDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  layout: PrintLayout.fromJson(json['layout'] as Map<String, dynamic>),
  logo: json['logo'] as PrintImageUrl?,
);

Map<String, dynamic> _$BlankSheetToJson(BlankSheet instance) =>
    <String, dynamic>{
      'clinic': instance.clinic,
      'doctor': instance.doctor,
      'layout': instance.layout,
      'logo': instance.logo,
    };
