// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'doctor_search_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoctorSearchResult _$DoctorSearchResultFromJson(Map<String, dynamic> json) =>
    DoctorSearchResult(
      clinics: (json['clinics'] as List<dynamic>)
          .map((e) => FoundClinic.fromJson(e as Map<String, dynamic>))
          .toList(),
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => FoundDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
      total: (json['total'] as num).toInt(),
    );

Map<String, dynamic> _$DoctorSearchResultToJson(DoctorSearchResult instance) =>
    <String, dynamic>{
      'clinics': instance.clinics,
      'doctors': instance.doctors,
      'nextCursor': instance.nextCursor,
      'total': instance.total,
    };
