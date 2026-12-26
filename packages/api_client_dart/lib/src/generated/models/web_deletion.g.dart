// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'web_deletion.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WebDeletion _$WebDeletionFromJson(Map<String, dynamic> json) => WebDeletion(
  attemptsLeft: (json['attemptsLeft'] as num?)?.toInt(),
  birthYearOf: $enumDecodeNullable(_$BirthYearOfEnumMap, json['birthYearOf']),
  deletion: json['deletion'] == null
      ? null
      : AccountDeletion.fromJson(json['deletion'] as Map<String, dynamic>),
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  next: $enumDecodeNullable(_$WebDeletionNextEnumMap, json['next']),
  opensAt: json['opensAt'] == null
      ? null
      : DateTime.parse(json['opensAt'] as String),
  plan: json['plan'] == null
      ? null
      : DeletionPlan.fromJson(json['plan'] as Map<String, dynamic>),
  state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
);

Map<String, dynamic> _$WebDeletionToJson(WebDeletion instance) =>
    <String, dynamic>{
      'attemptsLeft': instance.attemptsLeft,
      'birthYearOf': instance.birthYearOf,
      'deletion': instance.deletion,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'next': instance.next,
      'opensAt': instance.opensAt?.toIso8601String(),
      'plan': instance.plan,
      'state': instance.state,
    };

const _$BirthYearOfEnumMap = {
  BirthYearOf.holder: 'holder',
  BirthYearOf.family: 'family',
};

const _$WebDeletionNextEnumMap = {
  WebDeletionNext.birthYear: 'birth_year',
  WebDeletionNext.reception: 'reception',
  WebDeletionNext.appointments: 'appointments',
  WebDeletionNext.confirm: 'confirm',
  WebDeletionNext.waiting: 'waiting',
  WebDeletionNext.stopped: 'stopped',
  WebDeletionNext.noAccount: 'no_account',
  WebDeletionNext.done: 'done',
};

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
