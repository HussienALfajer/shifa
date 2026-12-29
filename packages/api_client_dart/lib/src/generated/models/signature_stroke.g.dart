// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'signature_stroke.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SignatureStroke _$SignatureStrokeFromJson(Map<String, dynamic> json) =>
    SignatureStroke(
      points: (json['points'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$SignatureStrokeToJson(SignatureStroke instance) =>
    <String, dynamic>{'points': instance.points};
