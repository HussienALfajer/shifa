// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_visit_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenVisitRequest _$OpenVisitRequestFromJson(Map<String, dynamic> json) =>
    OpenVisitRequest(
      branchId: json['branchId'] as String,
      commandId: json['commandId'] as String,
      patientId: json['patientId'] as String,
      appointmentId: json['appointmentId'] as String?,
      visitTypeId: json['visitTypeId'] as String?,
    );

Map<String, dynamic> _$OpenVisitRequestToJson(OpenVisitRequest instance) =>
    <String, dynamic>{
      'appointmentId': ?instance.appointmentId,
      'branchId': instance.branchId,
      'commandId': instance.commandId,
      'patientId': instance.patientId,
      'visitTypeId': ?instance.visitTypeId,
    };
