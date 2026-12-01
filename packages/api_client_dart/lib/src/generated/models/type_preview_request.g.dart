// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'type_preview_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TypePreviewRequest _$TypePreviewRequestFromJson(Map<String, dynamic> json) =>
    TypePreviewRequest(
      doctorIds: (json['doctorIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      roomIds: (json['roomIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$TypePreviewRequestToJson(TypePreviewRequest instance) =>
    <String, dynamic>{
      'doctorIds': instance.doctorIds,
      'roomIds': instance.roomIds,
    };
