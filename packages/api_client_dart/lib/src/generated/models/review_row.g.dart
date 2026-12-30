// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewRow _$ReviewRowFromJson(Map<String, dynamic> json) => ReviewRow(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$ReviewActionEnumMap, e))
      .toList(),
  branchId: json['branchId'] as String,
  cause: $enumDecode(_$ReviewCauseEnumMap, json['cause']),
  day: json['day'] as String,
  id: json['id'] as String,
  invoice: json['invoice'] == null
      ? null
      : ReviewInvoice.fromJson(json['invoice'] as Map<String, dynamic>),
  patient: AppAnswerPatient.fromJson(json['patient'] as Map<String, dynamic>),
  treatment: ReviewTreatment.fromJson(
    json['treatment'] as Map<String, dynamic>,
  ),
  amount: json['amount'] == null
      ? null
      : Money.fromJson(json['amount'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReviewRowToJson(ReviewRow instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'amount': ?instance.amount,
  'branchId': instance.branchId,
  'cause': instance.cause,
  'day': instance.day,
  'id': instance.id,
  'invoice': instance.invoice,
  'patient': instance.patient,
  'treatment': instance.treatment,
};

const _$ReviewActionEnumMap = {
  ReviewAction.charge: 'charge',
  ReviewAction.reduce: 'reduce',
  ReviewAction.leave: 'leave',
};

const _$ReviewCauseEnumMap = {
  ReviewCause.notCharged: 'not_charged',
  ReviewCause.notDone: 'not_done',
  ReviewCause.impossible: 'impossible',
  ReviewCause.noPrice: 'no_price',
};
