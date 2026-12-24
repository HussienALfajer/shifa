// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_movement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionMovement _$SessionMovementFromJson(Map<String, dynamic> json) =>
    SessionMovement(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      categoryId: json['categoryId'] as String?,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      id: json['id'] as String,
      kind: $enumDecode(_$SessionMovementKindEnumMap, json['kind']),
      nonCash: json['nonCash'] as bool,
      note: json['note'] as String?,
      photo: json['photo'] == null
          ? null
          : MovementPhoto.fromJson(json['photo'] as Map<String, dynamic>),
      ref: json['ref'] as String?,
      amount: json['amount'] == null
          ? null
          : Money.fromJson(json['amount'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SessionMovementToJson(SessionMovement instance) =>
    <String, dynamic>{
      'amount': ?instance.amount,
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'categoryId': instance.categoryId,
      'currency': instance.currency,
      'id': instance.id,
      'kind': instance.kind,
      'nonCash': instance.nonCash,
      'note': instance.note,
      'photo': instance.photo,
      'ref': instance.ref,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$SessionMovementKindEnumMap = {
  SessionMovementKind.sale: 'sale',
  SessionMovementKind.refund: 'refund',
  SessionMovementKind.expense: 'expense',
  SessionMovementKind.safeDeposit: 'safe_deposit',
  SessionMovementKind.floatAdjustment: 'float_adjustment',
  SessionMovementKind.change: 'change',
  SessionMovementKind.doctorPayout: 'doctor_payout',
};
