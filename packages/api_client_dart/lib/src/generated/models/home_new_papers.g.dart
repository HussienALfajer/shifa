// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_new_papers.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeNewPapers _$HomeNewPapersFromJson(Map<String, dynamic> json) =>
    HomeNewPapers(
      clinicName: json['clinicName'] as String,
      count: (json['count'] as num).toInt(),
      personId: json['personId'] as String,
    );

Map<String, dynamic> _$HomeNewPapersToJson(HomeNewPapers instance) =>
    <String, dynamic>{
      'clinicName': instance.clinicName,
      'count': instance.count,
      'personId': instance.personId,
    };
