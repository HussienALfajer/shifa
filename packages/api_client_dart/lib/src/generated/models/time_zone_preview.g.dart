// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'time_zone_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TimeZonePreview _$TimeZonePreviewFromJson(Map<String, dynamic> json) =>
    TimeZonePreview(
      futureCount: (json['futureCount'] as num).toInt(),
      offsetDiffers: json['offsetDiffers'] as bool,
      outsideHoursCount: (json['outsideHoursCount'] as num).toInt(),
    );

Map<String, dynamic> _$TimeZonePreviewToJson(TimeZonePreview instance) =>
    <String, dynamic>{
      'futureCount': instance.futureCount,
      'offsetDiffers': instance.offsetDiffers,
      'outsideHoursCount': instance.outsideHoursCount,
    };
