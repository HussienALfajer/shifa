// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_type_moved.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServiceTypeMoved _$ServiceTypeMovedFromJson(Map<String, dynamic> json) =>
    ServiceTypeMoved(
      fromServiceId: json['fromServiceId'] as String,
      typeId: json['typeId'] as String,
    );

Map<String, dynamic> _$ServiceTypeMovedToJson(ServiceTypeMoved instance) =>
    <String, dynamic>{
      'fromServiceId': instance.fromServiceId,
      'typeId': instance.typeId,
    };
