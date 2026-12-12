// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'equivalents.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Equivalents _$EquivalentsFromJson(Map<String, dynamic> json) => Equivalents(
  items: (json['items'] as List<dynamic>)
      .map((e) => Money.fromJson(e as Map<String, dynamic>))
      .toList(),
  ratesAt: json['ratesAt'] == null
      ? null
      : DateTime.parse(json['ratesAt'] as String),
);

Map<String, dynamic> _$EquivalentsToJson(Equivalents instance) =>
    <String, dynamic>{
      'items': instance.items,
      'ratesAt': instance.ratesAt?.toIso8601String(),
    };
