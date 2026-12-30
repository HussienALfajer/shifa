// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_preview_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopPreviewRequest _$StopPreviewRequestFromJson(Map<String, dynamic> json) =>
    StopPreviewRequest(
      itemIds: (json['itemIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$StopPreviewRequestToJson(StopPreviewRequest instance) =>
    <String, dynamic>{'itemIds': instance.itemIds};
