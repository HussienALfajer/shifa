// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'today_documents_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TodayDocumentsRequest _$TodayDocumentsRequestFromJson(
  Map<String, dynamic> json,
) => TodayDocumentsRequest(
  doctorId: json['doctorId'] as String?,
  query: json['query'] as String?,
  state: $enumDecodeNullable(_$TodayStateEnumMap, json['state']),
);

Map<String, dynamic> _$TodayDocumentsRequestToJson(
  TodayDocumentsRequest instance,
) => <String, dynamic>{
  'doctorId': instance.doctorId,
  'query': instance.query,
  'state': instance.state,
};

const _$TodayStateEnumMap = {
  TodayState.waiting: 'waiting',
  TodayState.printed: 'printed',
  TodayState.cancelled: 'cancelled',
};
