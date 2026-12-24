// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'already_decided.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AlreadyDecided _$AlreadyDecidedFromJson(Map<String, dynamic> json) =>
    AlreadyDecided(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
    );

Map<String, dynamic> _$AlreadyDecidedToJson(AlreadyDecided instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
    };
