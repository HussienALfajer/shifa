// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_done.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewDone _$ReviewDoneFromJson(Map<String, dynamic> json) => ReviewDone(
  ended: ReviewEnded.fromJson(json['ended'] as Map<String, dynamic>),
  invoice: json['invoice'] == null
      ? null
      : Invoice.fromJson(json['invoice'] as Map<String, dynamic>),
  receipt: json['receipt'] == null
      ? null
      : Receipt.fromJson(json['receipt'] as Map<String, dynamic>),
  reduction: json['reduction'] == null
      ? null
      : InvoiceReduction.fromJson(json['reduction'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReviewDoneToJson(ReviewDone instance) =>
    <String, dynamic>{
      'ended': instance.ended,
      'invoice': instance.invoice,
      'receipt': instance.receipt,
      'reduction': instance.reduction,
    };
