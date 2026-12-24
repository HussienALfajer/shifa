// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'address_answer.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddressAnswer _$AddressAnswerFromJson(Map<String, dynamic> json) =>
    AddressAnswer(
      address: json['address'] as String,
      free: json['free'] as bool,
      reason: $enumDecodeNullable(_$AddressProblemEnumMap, json['reason']),
    );

Map<String, dynamic> _$AddressAnswerToJson(AddressAnswer instance) =>
    <String, dynamic>{
      'address': instance.address,
      'free': instance.free,
      'reason': instance.reason,
    };

const _$AddressProblemEnumMap = {
  AddressProblem.taken: 'taken',
  AddressProblem.reserved: 'reserved',
  AddressProblem.shape: 'shape',
};
