// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_signature.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanSignature _$PlanSignatureFromJson(Map<String, dynamic> json) =>
    PlanSignature(
      strokes: (json['strokes'] as List<dynamic>)
          .map((e) => SignatureStroke.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PlanSignatureToJson(PlanSignature instance) =>
    <String, dynamic>{'strokes': instance.strokes};
