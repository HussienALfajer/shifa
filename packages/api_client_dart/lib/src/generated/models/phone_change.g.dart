// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneChange _$PhoneChangeFromJson(Map<String, dynamic> json) => PhoneChange(
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  moved: json['moved'] as bool,
  phoneMasked: json['phoneMasked'] as String?,
  state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
);

Map<String, dynamic> _$PhoneChangeToJson(PhoneChange instance) =>
    <String, dynamic>{
      'expiresAt': instance.expiresAt.toIso8601String(),
      'moved': instance.moved,
      'phoneMasked': instance.phoneMasked,
      'state': instance.state,
    };

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
