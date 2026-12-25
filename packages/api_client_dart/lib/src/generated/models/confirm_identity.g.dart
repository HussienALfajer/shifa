// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirm_identity.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConfirmIdentity _$ConfirmIdentityFromJson(Map<String, dynamic> json) =>
    ConfirmIdentity(
      birthYear: (json['birthYear'] as num).toInt(),
      commandId: json['commandId'] as String,
      family: json['family'] as String,
      father: json['father'] as String?,
      given: json['given'] as String,
      idSeen: json['idSeen'] as bool,
    );

Map<String, dynamic> _$ConfirmIdentityToJson(ConfirmIdentity instance) =>
    <String, dynamic>{
      'birthYear': instance.birthYear,
      'commandId': instance.commandId,
      'family': instance.family,
      'father': instance.father,
      'given': instance.given,
      'idSeen': instance.idSeen,
    };
