// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_signed.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSigned _$VisitSignedFromJson(Map<String, dynamic> json) => VisitSigned(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String,
);

Map<String, dynamic> _$VisitSignedToJson(VisitSigned instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
    };
