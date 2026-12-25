// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FavouriteList _$FavouriteListFromJson(Map<String, dynamic> json) =>
    FavouriteList(
      items: (json['items'] as List<dynamic>)
          .map((e) => Favourite.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$FavouriteListToJson(FavouriteList instance) =>
    <String, dynamic>{'items': instance.items};
