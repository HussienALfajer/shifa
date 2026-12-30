// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopPreview _$StopPreviewFromJson(Map<String, dynamic> json) => StopPreview(
  cancelled: (json['cancelled'] as List<dynamic>)
      .map((e) => StopItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  mayRefund: json['mayRefund'] as bool,
  parts: (json['parts'] as List<dynamic>)
      .map((e) => StopPart.fromJson(e as Map<String, dynamic>))
      .toList(),
  reduced: (json['reduced'] as List<dynamic>)
      .map((e) => StopItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  schedule: (json['schedule'] as List<dynamic>)
      .map((e) => StopScheduleRow.fromJson(e as Map<String, dynamic>))
      .toList(),
  versions: StopVersions.fromJson(json['versions'] as Map<String, dynamic>),
);

Map<String, dynamic> _$StopPreviewToJson(StopPreview instance) =>
    <String, dynamic>{
      'cancelled': instance.cancelled,
      'mayRefund': instance.mayRefund,
      'parts': instance.parts,
      'reduced': instance.reduced,
      'schedule': instance.schedule,
      'versions': instance.versions,
    };
