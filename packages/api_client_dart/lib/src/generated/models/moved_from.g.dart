// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'moved_from.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MovedFrom _$MovedFromFromJson(Map<String, dynamic> json) => MovedFrom(
  address: json['address'] as String,
  at: DateTime.parse(json['at'] as String),
  redirectsUntil: DateTime.parse(json['redirectsUntil'] as String),
);

Map<String, dynamic> _$MovedFromToJson(MovedFrom instance) => <String, dynamic>{
  'address': instance.address,
  'at': instance.at.toIso8601String(),
  'redirectsUntil': instance.redirectsUntil.toIso8601String(),
};
