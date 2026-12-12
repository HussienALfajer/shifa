// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_invoice_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateInvoiceRequest _$UpdateInvoiceRequestFromJson(
  Map<String, dynamic> json,
) => UpdateInvoiceRequest(
  expectVersion: (json['expectVersion'] as num).toInt(),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => InvoiceLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  discount: json['discount'] == null
      ? null
      : DiscountInput.fromJson(json['discount'] as Map<String, dynamic>),
  discountReasonCode: $enumDecodeNullable(
    _$DiscountReasonCodeEnumMap,
    json['discountReasonCode'],
  ),
);

Map<String, dynamic> _$UpdateInvoiceRequestToJson(
  UpdateInvoiceRequest instance,
) => <String, dynamic>{
  'discount': ?instance.discount,
  'discountReasonCode': ?instance.discountReasonCode,
  'expectVersion': instance.expectVersion,
  'lines': instance.lines,
};

const _$DiscountReasonCodeEnumMap = {
  DiscountReasonCode.humanitarian: 'humanitarian',
  DiscountReasonCode.relativeOrStaff: 'relative_or_staff',
  DiscountReasonCode.priceCorrection: 'price_correction',
  DiscountReasonCode.other: 'other',
};
