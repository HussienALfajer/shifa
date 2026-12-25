// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperLine _$PaperLineFromJson(Map<String, dynamic> json) => PaperLine(
  directions: json['directions'] as String,
  form: json['form'] as String?,
  name: json['name'] as String,
  quantity: (json['quantity'] as num?)?.toInt(),
  strength: json['strength'] as String?,
);

Map<String, dynamic> _$PaperLineToJson(PaperLine instance) => <String, dynamic>{
  'directions': instance.directions,
  'form': instance.form,
  'name': instance.name,
  'quantity': instance.quantity,
  'strength': instance.strength,
};
