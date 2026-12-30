// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_versions.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopVersions _$StopVersionsFromJson(Map<String, dynamic> json) => StopVersions(
  invoices: (json['invoices'] as List<dynamic>)
      .map((e) => StopInvoice.fromJson(e as Map<String, dynamic>))
      .toList(),
  plan: (json['plan'] as num).toInt(),
);

Map<String, dynamic> _$StopVersionsToJson(StopVersions instance) =>
    <String, dynamic>{'invoices': instance.invoices, 'plan': instance.plan};
