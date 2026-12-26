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
      deletesOn: json['deletesOn'] == null
          ? null
          : DateTime.parse(json['deletesOn'] as String),
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      hold: json['hold'] == null
          ? null
          : Hold.fromJson(json['hold'] as Map<String, dynamic>),
      identity: $enumDecodeNullable(_$SignInIdentityEnumMap, json['identity']),
      next: $enumDecodeNullable(_$SignInNextEnumMap, json['next']),
      opensAt: json['opensAt'] == null
          ? null
          : DateTime.parse(json['opensAt'] as String),
      state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
      token: json['token'] as String?,
    );

Map<String, dynamic> _$PatientSignInToJson(PatientSignIn instance) =>
    <String, dynamic>{
      'attemptsLeft': instance.attemptsLeft,
      'birthYearOf': instance.birthYearOf,
      'deletesOn': instance.deletesOn?.toIso8601String(),
      'expiresAt': instance.expiresAt.toIso8601String(),
      'hold': instance.hold,
      'identity': instance.identity,
      'next': instance.next,
      'opensAt': instance.opensAt?.toIso8601String(),
      'state': instance.state,
      'token': instance.token,
    };

const _$BirthYearOfEnumMap = {
  BirthYearOf.holder: 'holder',
  BirthYearOf.family: 'family',
};

const _$SignInIdentityEnumMap = {
  SignInIdentity.waiting: 'waiting',
  SignInIdentity.expired: 'expired',
  SignInIdentity.stopped: 'stopped',
};

const _$SignInNextEnumMap = {
  SignInNext.open: 'open',
  SignInNext.birthYear: 'birth_year',
  SignInNext.restore: 'restore',
  SignInNext.waiting: 'waiting',
  SignInNext.stopped: 'stopped',
};

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
