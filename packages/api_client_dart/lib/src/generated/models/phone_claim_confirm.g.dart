// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_claim_confirm.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneClaimConfirm _$PhoneClaimConfirmFromJson(Map<String, dynamic> json) =>
    PhoneClaimConfirm(
      commandId: json['commandId'] as String,
      personPresent: json['personPresent'] as bool,
    );

Map<String, dynamic> _$PhoneClaimConfirmToJson(PhoneClaimConfirm instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'personPresent': instance.personPresent,
    };
