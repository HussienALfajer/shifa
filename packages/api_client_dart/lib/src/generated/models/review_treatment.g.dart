// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_treatment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewTreatment _$ReviewTreatmentFromJson(Map<String, dynamic> json) =>
    ReviewTreatment(
      count: (json['count'] as num).toInt(),
      doctorName: json['doctorName'] as String?,
      name: json['name'] as String?,
      planId: json['planId'] as String?,
      planName: json['planName'] as String?,
      serviceId: json['serviceId'] as String?,
      teeth: (json['teeth'] as List<dynamic>)
          .map((e) => (e as num).toInt())
          .toList(),
    );

Map<String, dynamic> _$ReviewTreatmentToJson(ReviewTreatment instance) =>
    <String, dynamic>{
      'count': instance.count,
      'doctorName': instance.doctorName,
      'name': instance.name,
      'planId': instance.planId,
      'planName': instance.planName,
      'serviceId': instance.serviceId,
      'teeth': instance.teeth,
    };
