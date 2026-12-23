// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_visit_service_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddVisitServiceRequest _$AddVisitServiceRequestFromJson(
  Map<String, dynamic> json,
) => AddVisitServiceRequest(
  commandId: json['commandId'] as String,
  quantity: (json['quantity'] as num).toInt(),
  serviceId: json['serviceId'] as String,
);

Map<String, dynamic> _$AddVisitServiceRequestToJson(
  AddVisitServiceRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'quantity': instance.quantity,
  'serviceId': instance.serviceId,
};
