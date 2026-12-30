// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_versions_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopVersionsInput _$StopVersionsInputFromJson(Map<String, dynamic> json) =>
    StopVersionsInput(
      invoices: (json['invoices'] as List<dynamic>)
          .map((e) => StopInvoiceInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      plan: (json['plan'] as num).toInt(),
    );

Map<String, dynamic> _$StopVersionsInputToJson(StopVersionsInput instance) =>
    <String, dynamic>{'invoices': instance.invoices, 'plan': instance.plan};
