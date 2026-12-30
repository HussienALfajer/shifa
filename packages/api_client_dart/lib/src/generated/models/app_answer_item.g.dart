// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'app_answer_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppAnswerItem _$AppAnswerItemFromJson(Map<String, dynamic> json) =>
    AppAnswerItem(
      id: json['id'] as String,
      name: json['name'] as String,
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$AppAnswerItemToJson(AppAnswerItem instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'teeth': instance.teeth,
    };
