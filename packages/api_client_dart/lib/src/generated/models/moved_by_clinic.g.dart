// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'moved_by_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MovedByClinic _$MovedByClinicFromJson(Map<String, dynamic> json) =>
    MovedByClinic(
      at: DateTime.parse(json['at'] as String),
      from: DateTime.parse(json['from'] as String),
    );

Map<String, dynamic> _$MovedByClinicToJson(MovedByClinic instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'from': instance.from.toIso8601String(),
    };
