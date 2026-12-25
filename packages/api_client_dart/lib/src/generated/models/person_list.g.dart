// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PersonList _$PersonListFromJson(Map<String, dynamic> json) => PersonList(
  items: (json['items'] as List<dynamic>)
      .map((e) => AccountPerson.fromJson(e as Map<String, dynamic>))
      .toList(),
  limit: (json['limit'] as num).toInt(),
  unavailable: (json['unavailable'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$PersonListToJson(PersonList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'limit': instance.limit,
      'unavailable': instance.unavailable,
    };
