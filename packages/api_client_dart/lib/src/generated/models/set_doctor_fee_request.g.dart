// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'set_doctor_fee_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SetDoctorFeeRequest _$SetDoctorFeeRequestFromJson(Map<String, dynamic> json) =>
    SetDoctorFeeRequest(
      commandId: json['commandId'] as String,
      expectVersion: (json['expectVersion'] as num).toInt(),
      serviceId: json['serviceId'] as String?,
    );

Map<String, dynamic> _$SetDoctorFeeRequestToJson(
  SetDoctorFeeRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'serviceId': instance.serviceId,
};
