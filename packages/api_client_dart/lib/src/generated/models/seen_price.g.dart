// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'seen_price.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SeenPrice _$SeenPriceFromJson(Map<String, dynamic> json) => SeenPrice(
  id: json['id'] as String,
  net: Money.fromJson(json['net'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SeenPriceToJson(SeenPrice instance) => <String, dynamic>{
  'id': instance.id,
  'net': instance.net,
};
