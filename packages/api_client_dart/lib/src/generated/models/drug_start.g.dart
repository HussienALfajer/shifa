// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'drug_start.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DrugStart _$DrugStartFromJson(Map<String, dynamic> json) => DrugStart(
  favourites: (json['favourites'] as List<dynamic>)
      .map((e) => FavouriteDrug.fromJson(e as Map<String, dynamic>))
      .toList(),
  listState: PlatformListState.fromJson(
    json['listState'] as Map<String, dynamic>,
  ),
  recent: (json['recent'] as List<dynamic>)
      .map((e) => Drug.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$DrugStartToJson(DrugStart instance) => <String, dynamic>{
  'favourites': instance.favourites,
  'listState': instance.listState,
  'recent': instance.recent,
};
