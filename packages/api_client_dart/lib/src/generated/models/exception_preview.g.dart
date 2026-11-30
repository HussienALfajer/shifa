// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'exception_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExceptionPreview _$ExceptionPreviewFromJson(Map<String, dynamic> json) =>
    ExceptionPreview(
      affectedCount: (json['affectedCount'] as num).toInt(),
      inactive: json['inactive'] as bool,
      items: (json['items'] as List<dynamic>)
          .map((e) => PreviewAppointment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ExceptionPreviewToJson(ExceptionPreview instance) =>
    <String, dynamic>{
      'affectedCount': instance.affectedCount,
      'inactive': instance.inactive,
      'items': instance.items,
    };
