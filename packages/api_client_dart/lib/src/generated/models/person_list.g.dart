// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'person_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PersonList _$PersonListFromJson(Map<String, dynamic> json) => PersonList(
  items: (json['items'] as List<dynamic>)
      .map((e) => Person.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PersonListToJson(PersonList instance) =>
    <String, dynamic>{'items': instance.items};
