// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_missing_lab.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementMissingLab _$StatementMissingLabFromJson(Map<String, dynamic> json) =>
    StatementMissingLab(
      invoiceId: json['invoiceId'] as String,
      onValue: json['on'] as String,
      service: json['service'] as String,
    );

Map<String, dynamic> _$StatementMissingLabToJson(
  StatementMissingLab instance,
) => <String, dynamic>{
  'invoiceId': instance.invoiceId,
  'on': instance.onValue,
  'service': instance.service,
};
