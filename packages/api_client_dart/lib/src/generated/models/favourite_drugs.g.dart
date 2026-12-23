// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite_drugs.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FavouriteDrugs _$FavouriteDrugsFromJson(Map<String, dynamic> json) =>
    FavouriteDrugs(
      items: (json['items'] as List<dynamic>)
          .map((e) => FavouriteDrug.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$FavouriteDrugsToJson(FavouriteDrugs instance) =>
    <String, dynamic>{'items': instance.items};
