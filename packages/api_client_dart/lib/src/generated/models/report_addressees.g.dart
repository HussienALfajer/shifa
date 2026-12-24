// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_addressees.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportAddressees _$ReportAddresseesFromJson(Map<String, dynamic> json) =>
    ReportAddressees(
      items: (json['items'] as List<dynamic>).map((e) => e as String).toList(),
    );

Map<String, dynamic> _$ReportAddresseesToJson(ReportAddressees instance) =>
    <String, dynamic>{'items': instance.items};
