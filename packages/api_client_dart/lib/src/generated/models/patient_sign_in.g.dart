// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_sign_in.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientSignIn _$PatientSignInFromJson(Map<String, dynamic> json) =>
    PatientSignIn(
      attemptsLeft: (json['attemptsLeft'] as num?)?.toInt(),
      birthYearOf: $enumDecodeNullable(
        _$BirthYearOfEnumMap,
        json['birthYearOf'],
      ),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      hold: json['hold'] == null
          ? null
          : Hold.fromJson(json['hold'] as Map<String, dynamic>),
      next: $enumDecodeNullable(_$SignInNextEnumMap, json['next']),
      state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
    );

Map<String, dynamic> _$PatientSignInToJson(PatientSignIn instance) =>
    <String, dynamic>{
      'attemptsLeft': instance.attemptsLeft,
      'birthYearOf': instance.birthYearOf,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'hold': instance.hold,
      'next': instance.next,
      'state': instance.state,
    };

const _$BirthYearOfEnumMap = {
  BirthYearOf.holder: 'holder',
  BirthYearOf.family: 'family',
};

const _$SignInNextEnumMap = {
  SignInNext.open: 'open',
  SignInNext.birthYear: 'birth_year',
};

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
