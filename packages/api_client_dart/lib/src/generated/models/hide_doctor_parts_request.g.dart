// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'hide_doctor_parts_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HideDoctorPartsRequest _$HideDoctorPartsRequestFromJson(
  Map<String, dynamic> json,
) => HideDoctorPartsRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  photo: json['photo'] as bool,
  text: json['text'] as bool,
);

Map<String, dynamic> _$HideDoctorPartsRequestToJson(
  HideDoctorPartsRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'photo': instance.photo,
  'text': instance.text,
};
