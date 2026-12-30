// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopItem _$StopItemFromJson(Map<String, dynamic> json) => StopItem(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  id: json['id'] as String,
  name: json['name'] as String,
  teeth: (json['teeth'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
);

Map<String, dynamic> _$StopItemToJson(StopItem instance) => <String, dynamic>{
  'amount': instance.amount,
  'id': instance.id,
  'name': instance.name,
  'teeth': instance.teeth,
};
