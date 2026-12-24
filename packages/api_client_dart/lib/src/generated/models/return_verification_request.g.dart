// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'return_verification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReturnVerificationRequest _$ReturnVerificationRequestFromJson(
  Map<String, dynamic> json,
) => ReturnVerificationRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  papers: (json['papers'] as List<dynamic>)
      .map((e) => ReturnedPaper.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ReturnVerificationRequestToJson(
  ReturnVerificationRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'papers': instance.papers,
};
