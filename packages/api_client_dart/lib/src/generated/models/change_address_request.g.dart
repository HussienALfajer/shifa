// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_address_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeAddressRequest _$ChangeAddressRequestFromJson(
  Map<String, dynamic> json,
) => ChangeAddressRequest(
  address: json['address'] as TypedAddress,
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$ChangeAddressRequestToJson(
  ChangeAddressRequest instance,
) => <String, dynamic>{
  'address': instance.address,
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
};
