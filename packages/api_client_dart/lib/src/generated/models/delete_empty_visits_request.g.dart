// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'delete_empty_visits_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteEmptyVisitsRequest _$DeleteEmptyVisitsRequestFromJson(
  Map<String, dynamic> json,
) => DeleteEmptyVisitsRequest(
  visitIds: (json['visitIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$DeleteEmptyVisitsRequestToJson(
  DeleteEmptyVisitsRequest instance,
) => <String, dynamic>{'visitIds': instance.visitIds};
