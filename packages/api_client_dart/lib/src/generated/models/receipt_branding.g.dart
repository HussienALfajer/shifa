// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_branding.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptBranding _$ReceiptBrandingFromJson(Map<String, dynamic> json) =>
    ReceiptBranding(
      logo: json['logo'] as PrintImageUrl?,
      printedName: json['printedName'] as String,
    );

Map<String, dynamic> _$ReceiptBrandingToJson(ReceiptBranding instance) =>
    <String, dynamic>{
      'logo': instance.logo,
      'printedName': instance.printedName,
    };
