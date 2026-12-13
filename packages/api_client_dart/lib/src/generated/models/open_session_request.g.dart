// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_session_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenSessionRequest _$OpenSessionRequestFromJson(Map<String, dynamic> json) =>
    OpenSessionRequest(
      branchId: json['branchId'] as String,
      float: (json['float'] as List<dynamic>)
          .map((e) => SessionFloatInput.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$OpenSessionRequestToJson(OpenSessionRequest instance) =>
    <String, dynamic>{'branchId': instance.branchId, 'float': instance.float};
