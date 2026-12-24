// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationCounts _$VerificationCountsFromJson(Map<String, dynamic> json) =>
    VerificationCounts(
      all: (json['all'] as num).toInt(),
      licences: (json['licences'] as num).toInt(),
      places: (json['places'] as num).toInt(),
      waiting: (json['waiting'] as num).toInt(),
    );

Map<String, dynamic> _$VerificationCountsToJson(VerificationCounts instance) =>
    <String, dynamic>{
      'all': instance.all,
      'licences': instance.licences,
      'places': instance.places,
      'waiting': instance.waiting,
    };
